-- Run with psql -v ON_ERROR_STOP=1 on a disposable database after all Maker migrations.
begin;
do $$
declare
  v jsonb := '{"owner":10,"repoId":20,"githubOwnerId":30,"githubOwnerType":"Organization","approved":{"profile":{"statement":"fixture"}}}';
  successor jsonb := v || '{"owner":11,"sequence":1}';
  audit jsonb := '{"moderator":99,"evidence":"fixture"}';
begin
  assert not has_function_privilege('anon', 'public.maker_v2_record_org_admin(text,bigint,bigint,bigint,boolean)', 'execute');
  assert not has_function_privilege('authenticated', 'public.maker_v2_record_org_admin(text,bigint,bigint,bigint,boolean)', 'execute');
  assert has_function_privilege('service_role', 'public.maker_v2_record_org_admin(text,bigint,bigint,bigint,boolean)', 'execute');
  assert public.maker_v2_org_claim_status('fixture',10,20,30) = 'missing';
  assert not public.maker_v2_record_org_admin('fixture',10,20,30,false);
  assert public.maker_v2_org_claim_status('fixture',10,20,30) = 'missing';
  assert public.maker_v2_record_org_admin('fixture',10,20,30,true);
  assert public.maker_v2_org_claim_status('fixture',10,20,30) = 'github_admin';
  assert not public.maker_v2_has_reviewed_claim('fixture',10,20,30);
  assert not public.maker_v2_owner_cas('sibling',0,v);
  assert not public.maker_v2_owner_cas('fixture',0,v || '{"owner":11}');
  assert not public.maker_v2_owner_cas('fixture',0,v || '{"repoId":21}');
  assert not public.maker_v2_owner_cas('fixture',0,v || '{"githubOwnerId":31}');
  assert public.maker_v2_owner_cas('fixture',0,v);
  assert not public.maker_v2_owner_cas('fixture',0,v);
  assert public.maker_v2_can_export('fixture',1);
  assert not public.maker_v2_can_export('fixture',2);
  assert public.maker_v2_record_org_admin('fixture',11,20,30,true);
  assert not public.maker_v2_owner_recover('fixture',1,successor,audit);

  update maker_v2_private.reviewed_claim set admin_expires_at = now() - interval '1 minute'
    where listing = 'fixture' and github_user = 10;
  assert public.maker_v2_org_claim_status('fixture',10,20,30) = 'expired';
  assert not public.maker_v2_owner_cas('fixture',1,v);
  assert not public.maker_v2_can_export('fixture',1);
  assert not public.maker_v2_owner_recover('fixture',1,successor,audit);
  assert public.maker_v2_record_org_admin('fixture',10,20,30,true);
  assert public.maker_v2_can_export('fixture',1);
  assert not public.maker_v2_record_org_admin('fixture',10,20,30,false);
  assert public.maker_v2_org_claim_status('fixture',10,20,30) = 'provider_denied';
  assert not public.maker_v2_can_export('fixture',1);
  assert public.maker_v2_record_org_admin('fixture',10,20,30,true);
  assert public.maker_v2_org_claim_status('fixture',10,20,30) = 'github_admin';

  assert not public.maker_v2_record_org_admin('fixture',10,20,30,false);
  update maker_v2_private.reviewed_claim set revoked_at = clock_timestamp()
    where listing = 'fixture' and github_user = 10;
  assert public.maker_v2_org_claim_status('fixture',10,20,30) = 'revoked';
  assert not public.maker_v2_record_org_admin('fixture',10,20,30,true);
  assert not public.maker_v2_can_export('fixture',1);
  update maker_v2_private.reviewed_claim set admin_expires_at = now() - interval '1 minute'
    where listing = 'fixture' and github_user = 11;
  assert not public.maker_v2_owner_recover('fixture',1,successor,audit);
  assert public.maker_v2_record_org_admin('fixture',11,20,30,true);
  assert public.maker_v2_owner_recover('fixture',1,successor,audit);
  assert public.maker_v2_owner_read('fixture') #>> '{value,owner}' = '11';
  assert not public.maker_v2_owner_recover('fixture',1,successor,audit);

  insert into maker_v2_private.reviewed_claim (listing,github_user,github_repo,github_owner,reviewed_by,evidence_reference)
    values ('manual',10,20,30,'operator','prior-case');
  assert public.maker_v2_record_org_admin('manual',10,20,30,true);
  assert not public.maker_v2_record_org_admin('manual',10,20,30,false);
  assert public.maker_v2_org_claim_status('manual',10,20,30) = 'reviewed';
  assert public.maker_v2_has_reviewed_claim('manual',10,20,30);
  assert public.maker_v2_owner_cas('manual',0,v);
  assert public.maker_v2_can_export('manual',1);
  assert (select reviewed_by = 'operator' and evidence_reference = 'prior-case' and admin_expires_at is null
    from maker_v2_private.reviewed_claim where listing = 'manual');
  update maker_v2_private.reviewed_claim set revoked_at = clock_timestamp() where listing = 'manual';
  assert not public.maker_v2_record_org_admin('manual',10,20,30,true);
  assert not public.maker_v2_owner_cas('manual',1,v);
  assert not public.maker_v2_can_export('manual',1);
end $$;
set local role service_role;
do $$
begin
  assert public.maker_v2_record_org_admin('service',10,20,30,true);
  assert public.maker_v2_org_claim_status('service',10,20,30) = 'github_admin';
end $$;
rollback;
