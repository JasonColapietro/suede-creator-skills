// Probe the same stdio interface an installed client uses. Never run install commands.
import { execFileSync } from 'node:child_process';
import { isDeepStrictEqual } from 'node:util';
import { installCommands, repo } from './pack-ship.mjs';

const surfaces = ['codex', 'plugin', 'claude', 'mcp', 'all'];
const bundles = {
  workflow: 'suede-workflow-skills', consumer: 'suede-workflow-skills',
  creator: 'suede-creator-skills', artist: 'suede-creator-skills',
  marketing: 'suede-marketing'
};

export function probeProfile(profile, names, server = 'mcp/suede-skills-mcp.mjs') {
  const packets = [];
  function request(id, method, params) {
    packets.push(JSON.stringify({ jsonrpc: '2.0', id, method, params }));
  }
  const tool = (id, name, args = {}) => request(id, 'tools/call', { name, arguments: args });
  request('init', 'initialize', {
    protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'pack-ship', version: '1' }
  });
  request(undefined, 'notifications/initialized', {});
  tool('skills', 'list_suede_skills');
  tool('groups', 'list_suede_specialties');
  for (const surface of surfaces) tool(surface, 'suede_install_options', { surface });
  for (const uri of ['specialties', 'plugins']) request(uri, 'resources/read', { uri: 'suede://' + uri });
  for (const name of names) tool('get/' + name, 'get_suede_skill', { name });
  const stdout = execFileSync(process.execPath, [server, '--profile', profile], {
    input: packets.join('\n') + '\n', encoding: 'utf8', timeout: 15000, maxBuffer: 4 * 1024 * 1024,
    env: { ...process.env, SUEDE_MCP_OFFLINE: '1' }
  });
  const replies = Object.fromEntries(stdout.trim().split('\n').map(line => {
    const { id, result, error } = JSON.parse(line);
    if (error) throw new Error(id + ': ' + error.message);
    return [id, result];
  }));
  if (!replies.init?.serverInfo) throw new Error('MCP initialization failed');
  return replies;
}

function folderCommand(names) {
  return 'python3 ~/.codex/skills/.system/skill-installer/scripts/install-skill-from-github.py --repo ' +
    repo + ' --path ' + names.map(name => 'skills/' + name).join(' ');
}

function compareNames(label, expected, actual, report) {
  for (const name of expected) if (!actual.includes(name)) report(label + ' missing ' + name);
  for (const name of actual) if (!expected.includes(name)) report(label + ' unexpected ' + name);
  if (new Set(actual).size !== actual.length) report(label + ' contains duplicates');
}

export function checkProfile(profile, expected, replies, report) {
  const names = expected.map(s => s.name);
  const visible = replies.skills.structuredContent.skills;
  compareNames('list_suede_skills', names, visible.map(s => s.name), report);
  for (const name of names) {
    const lookup = replies['get/' + name];
    if (!lookup?.structuredContent?.found || lookup.isError || lookup.structuredContent.skill?.name !== name) report('get_suede_skill failed for ' + name);
  }

  const groups = replies.groups.structuredContent.specialties;
  compareNames('specialties', [...new Set(expected.map(s => s.specialty))], groups.map(g => g.key), report);
  for (const group of groups) {
    const members = visible.filter(s => s.specialty === group.key);
    if (group.count !== members.length) report(group.key + ' advertises ' + group.count + ', lists ' + members.length);
    compareNames(group.key + ' lanes', [...new Set(members.map(s => s.lane))], group.lanes.map(l => l.label), report);
    for (const lane of group.lanes) {
      const count = members.filter(s => s.lane === lane.label).length;
      if (lane.count !== count) report(group.key + '/' + lane.label + ' advertises ' + lane.count + ', lists ' + count);
    }
  }
  if (!isDeepStrictEqual(groups, JSON.parse(replies.specialties.contents[0].text))) report('suede://specialties differs from tool');

  const plugins = replies.all.structuredContent.plugins;
  if (bundles[profile]) compareNames('plugins', [bundles[profile]], plugins.map(p => p.name), report);
  for (const plugin of plugins) {
    const scoped = plugin.skills.filter(name => names.includes(name));
    if (!scoped.length || plugin.publicInstall !== folderCommand(scoped)) report(plugin.name + ' has incorrect install folders');
  }
  for (const name of names) {
    if (!plugins.some(p => p.skills.includes(name))) report('no suggested plugin contains ' + name);
  }
  for (const surface of surfaces) {
    const result = replies[surface];
    const commands = result.structuredContent.commands;
    const text = result.content[0].text;
    const required = {};
    if (surface === 'codex' || surface === 'all') {
      required.codex = installCommands.Codex;
      if (profile !== 'all') {
        required.profileCodex = folderCommand(names);
      }
    }
    if (['plugin', 'claude', 'all'].includes(surface)) required.plugin = installCommands['Claude Code'];
    if (surface === 'mcp' || surface === 'all') {
      required.mcp = 'git clone https://github.com/' + repo + '.git\nnode suede-creator-skills/mcp/suede-skills-mcp.mjs --profile ' + profile;
    }
    for (const [key, command] of Object.entries(required)) {
      if (commands?.[key] !== command || !text.includes('\n' + command + '\n')) report(surface + ' missing or stale ' + key + ' install command');
    }
  }
  if (replies.plugins.contents[0].text !== replies.all.content[0].text) report('suede://plugins differs from tool');
}

export function auditProfiles(catalog, marketplace, server) {
  const issues = [];
  const specialties = ['ship', 'craft', 'found', 'demand', 'revenue', 'position'];
  compareNames('MCP specialty profiles', specialties, catalog.specialties.map(s => s.key), issue => issues.push(issue));
  const profiles = ['all', ...Object.keys(bundles), ...specialties];
  const members = name => catalog.plugins.find(p => p.name === name).skills;
  const marketing = marketplace.plugins.find(p => p.name === bundles.marketing).skills.map(s => s.replace(/^\.\//, ''));
  compareNames('MCP marketing bundle', marketing, members(bundles.marketing), issue => issues.push(issue));
  for (const profile of profiles) {
    const report = issue => issues.push('MCP ' + profile + ': ' + issue);
    try {
      // Creator skills also ship in the workflow bundle but have their own area.
      const bundle = bundles[profile];
      const expected = catalog.skills.filter(skill => {
        if (!bundle) return profile === 'all' || skill.specialty === profile;
        if (bundle === bundles.marketing) return marketing.includes(skill.name);
        if (bundle === bundles.workflow && members(bundles.creator).includes(skill.name)) return false;
        return members(bundle).includes(skill.name);
      });
      if (!expected.length) report('empty profile');
      checkProfile(profile, expected, probeProfile(profile, expected.map(s => s.name), server), report);
    } catch (error) {
      report(error.message);
    }
  }
  return { profiles, issues };
}
