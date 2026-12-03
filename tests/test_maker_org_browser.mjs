import assert from 'node:assert/strict';

export async function verifyMakerOrganizationClaim(page, base) {
  const url = base + '/directory/maker/?id=asoscan';
  const api = '**/api/maker/?*';
  const listing = {id:'asoscan', name:'ASOScan', repo:'ASOScan/aso-skills'};
  let signedIn = false, verified = false, claimed = false, claims = 0;
  const verify = page.getByRole('button', {name:'Verify listing ownership'});
  const org = page.getByRole('link', {name:'Verify organization admin with GitHub'});
  await page.route(api, async route => {
    const action = new URL(route.request().url()).searchParams.get('action');
    if (action === 'listing') {
      return route.fulfill(signedIn ? {json:{listing, claimed}} : {status:401, json:{error:'sign_in_required'}});
    }
    assert.equal(action, 'claim');
    assert.equal(route.request().method(), 'POST');
    claims++;
    claimed = verified;
    return route.fulfill(verified ? {json:true} : {status:403, json:{error:'organization_verification_required'}});
  });
  try {
    await page.goto(url);
    assert.equal(await page.getByRole('link', {name:'Continue with GitHub'}).getAttribute('href'), '/api/maker/?action=sign-in&id=asoscan');
    signedIn = true;
    await page.goto(url);
    await verify.click();
    assert.equal(await org.getAttribute('href'), '/api/maker/?action=sign-in&id=asoscan&verify=org');
    assert.match(await page.locator('#status').textContent(), /read-only/);

    await page.goto(url + '&org=unverified');
    await org.waitFor();
    assert.equal(await page.getByRole('link', {name:'Contact Suede for a review'}).getAttribute('href'), 'https://suedeai.ai/contact');
    assert.match(await page.locator('#status').textContent(), /could not confirm/);
    assert.equal(new URL(page.url()).searchParams.has('org'), false);

    verified = true;
    await page.goto(url + '&org=verified');
    await verify.waitFor();
    assert.match(await page.locator('#status').textContent(), /finish your claim/);
    assert.equal(claims, 1, 'returning from GitHub must never submit the claim');
    await verify.click();
    await page.getByRole('heading', {name:'Edit your maker profile'}).waitFor();
    assert.equal(claims, 2);
  } finally {
    await page.unroute(api);
  }
}
