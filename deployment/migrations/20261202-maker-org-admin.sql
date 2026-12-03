-- Apply to the dedicated Directory database before enabling organization admin verification.
begin;
alter table maker_v2_private.reviewed_claim
  add column admin_expires_at timestamptz,
  add column admin_denied boolean not null default false,
  add check (not admin_denied or admin_expires_at is not null);

-- An operator's explicit revocation always takes precedence over provider evidence.
create function maker_v2_private.claim_status(proof maker_v2_private.reviewed_claim, at_time timestamptz)
returns text language sql immutable set search_path = '' as $$
  select case
    when proof.github_user is null then 'missing'
    when proof.revoked_at is not null then 'revoked'
    when proof.admin_denied then 'provider_denied'
    when proof.admin_expires_at is null then 'reviewed'
    when proof.admin_expires_at <= at_time then 'expired'
    else 'github_admin'
  end
$$;

create function public.maker_v2_org_claim_status(p_listing text,p_user bigint,p_repo bigint,p_owner bigint)
returns text language sql stable security definer set search_path = '' as $$
  select coalesce((select maker_v2_private.claim_status(proof, statement_timestamp())
    from maker_v2_private.reviewed_claim proof where proof.listing=p_listing and proof.github_user=p_user
      and proof.github_repo=p_repo and proof.github_owner=p_owner), 'missing')
$$;

-- During rollout, older app instances must only recognize manually reviewed records.
create or replace function public.maker_v2_has_reviewed_claim(p_listing text,p_user bigint,p_repo bigint,p_owner bigint)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.maker_v2_org_claim_status(p_listing,p_user,p_repo,p_owner) = 'reviewed'
$$;

create function maker_v2_private.lock_claim_status(p_listing text,p_user bigint,p_repo bigint,p_owner bigint)
returns text language plpgsql set search_path = '' as $$
declare proof maker_v2_private.reviewed_claim%rowtype;
begin
  select * into proof from maker_v2_private.reviewed_claim r
    where r.listing=p_listing and r.github_user=p_user and r.github_repo=p_repo and r.github_owner=p_owner
    for share;
  return maker_v2_private.claim_status(proof,clock_timestamp());
end
$$;

-- Only the server records the result of the signed-in user's listing-bound GitHub check.
-- Omit tokens, logins and member data. A negative check never creates a grant.
create function public.maker_v2_record_org_admin(p_listing text,p_user bigint,p_repo bigint,p_owner bigint,p_active boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if p_active is not true then
    if p_active is false then
      update maker_v2_private.reviewed_claim set admin_denied=true where listing=p_listing
        and github_user=p_user and github_repo=p_repo and github_owner=p_owner
        and admin_expires_at is not null and revoked_at is null;
    end if;
    return false;
  end if;
  insert into maker_v2_private.reviewed_claim as proof
    (listing,github_user,github_repo,github_owner,reviewed_at,reviewed_by,evidence_reference,admin_expires_at)
  values (p_listing,p_user,p_repo,p_owner,statement_timestamp(),'github-membership',
    'Authenticated active organization administrator',statement_timestamp() + interval '7 days')
  on conflict (listing,github_user,github_repo,github_owner) do update
    set reviewed_at=excluded.reviewed_at, admin_expires_at=excluded.admin_expires_at, admin_denied=false
    where proof.revoked_at is null and proof.admin_expires_at is not null;
  return maker_v2_private.lock_claim_status(p_listing,p_user,p_repo,p_owner) in ('reviewed','github_admin');
end
$$;

create or replace function public.maker_v2_owner_cas(p_listing text,p_expected bigint,p_value jsonb)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if p_value ->> 'githubOwnerType' = 'Organization' and
    maker_v2_private.lock_claim_status(p_listing,(p_value->>'owner')::bigint,
      (p_value->>'repoId')::bigint,(p_value->>'githubOwnerId')::bigint) not in ('reviewed','github_admin')
  then return false; end if;
  if p_expected = 0 then
    insert into maker_v2_private.owner_state (listing, version, value)
    values (p_listing, 1, p_value) on conflict (listing) do nothing;
  elsif p_expected > 0 and p_expected < 9007199254740991 then
    update maker_v2_private.owner_state as own set version = own.version + 1, value = p_value
    where own.listing = p_listing and own.version = p_expected;
  else
    return false;
  end if;
  return found;
end
$$;

create or replace function public.maker_v2_owner_recover(p_listing text,p_expected bigint,p_successor jsonb,p_audit jsonb)
returns boolean language plpgsql security definer set search_path = '' as $$
declare old_record maker_v2_private.owner_state%rowtype;
declare nominee bigint := (p_successor->>'owner')::bigint;
declare staff bigint := (p_audit->>'moderator')::bigint;
declare repo bigint := (p_successor->>'repoId')::bigint;
declare owner_id bigint := (p_successor->>'githubOwnerId')::bigint;
declare owner_type text := p_successor->>'githubOwnerType';
declare next_seq bigint := (p_successor->>'sequence')::bigint;
begin
  select * into old_record from maker_v2_private.owner_state o where o.listing=p_listing for update;
  if not found or p_expected is null or p_expected<>old_record.version or old_record.version>=9007199254740991
    or nominee is null or nominee<=0 or staff is null or staff<=0 or nominee=staff
    or (old_record.value->>'owner')::bigint in (nominee,staff)
    or repo is null or repo<>(old_record.value->>'repoId')::bigint
    or owner_id is null or owner_id<=0 or owner_type is null or owner_type not in ('User','Organization')
    or (owner_type='User' and owner_id<>nominee)
    or next_seq is null or next_seq>9007199254740991 or next_seq<=greatest(
      0, (old_record.value->>'editVersion')::bigint, (old_record.value->>'sequence')::bigint,
      (old_record.value #>> '{revision,version}')::bigint,
      (old_record.value #>> '{requests,re-review,version}')::bigint,
      (old_record.value #>> '{requests,improvement,version}')::bigint)
  then return false; end if;
  if old_record.value->>'githubOwnerType'='Organization'
    and owner_type='Organization' and owner_id=(old_record.value->>'githubOwnerId')::bigint then
    -- Expiry alone cannot establish that the prior owner lost their role.
    if maker_v2_private.lock_claim_status(p_listing,(old_record.value->>'owner')::bigint,repo,owner_id)
      not in ('revoked','provider_denied') then return false; end if;
  end if;
  if owner_type='Organization' and maker_v2_private.lock_claim_status(p_listing,nominee,repo,owner_id)
    not in ('reviewed','github_admin') then return false; end if;
  insert into maker_v2_private.recovery_archive(listing,old_version,old_value,moderator,successor,evidence)
    values(p_listing,old_record.version,old_record.value,staff,nominee,p_audit->>'evidence');
  update maker_v2_private.owner_state o set version=o.version+1,
    value=pg_catalog.jsonb_build_object('owner',nominee,'repoId',repo,'githubOwnerId',owner_id,
      'githubOwnerType',owner_type,'sequence',next_seq,'editVersion',next_seq,'revision',null,'approved',null)
    where o.listing=p_listing;
  return found;
end
$$;

create or replace function public.maker_v2_can_export(p_listing text,p_expected bigint)
returns boolean language plpgsql security definer set search_path = '' as $$
declare own jsonb;
begin
  select value into own from maker_v2_private.owner_state where listing=p_listing and version=p_expected for share;
  if not found or jsonb_typeof(own #> '{approved,profile}') is distinct from 'object' then return false; end if;
  if own->>'githubOwnerType' = 'User' then return true; end if;
  return own->>'githubOwnerType' = 'Organization' and maker_v2_private.lock_claim_status(
    p_listing,(own->>'owner')::bigint,(own->>'repoId')::bigint,(own->>'githubOwnerId')::bigint)
    in ('reviewed','github_admin');
end
$$;

revoke all on function maker_v2_private.claim_status(maker_v2_private.reviewed_claim,timestamptz),
  maker_v2_private.lock_claim_status(text,bigint,bigint,bigint)
  from public, anon, authenticated, service_role;
revoke all on function public.maker_v2_record_org_admin(text,bigint,bigint,bigint,boolean),
  public.maker_v2_org_claim_status(text,bigint,bigint,bigint) from public, anon, authenticated;
grant execute on function public.maker_v2_record_org_admin(text,bigint,bigint,bigint,boolean),
  public.maker_v2_org_claim_status(text,bigint,bigint,bigint) to service_role;
commit;
