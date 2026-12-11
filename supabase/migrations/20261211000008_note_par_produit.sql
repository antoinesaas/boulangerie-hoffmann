-- Note par produit : « bien cuite » s'applique à la baguette, pas à toute la commande.
-- La vendeuse la saisit sous le produit ; le fornil la voit sous la ligne de ce produit.
alter table public.lignes_commande add column note text check (char_length(note) <= 200);

create or replace function public.generer_recurrences(p_jusqu_au date)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_aujourdhui date := (now() at time zone 'Europe/Paris')::date;
  v_fin date := least(p_jusqu_au, v_aujourdhui + 120);
  v_jour date;
  v_id uuid;
  v_nb integer := 0;
  r record;
begin
  if public.mon_role() is null then
    raise exception 'Accès refusé' using errcode = '42501';
  end if;

  for r in select * from public.commandes_recurrentes where actif loop
    v_jour := greatest(r.date_debut, v_aujourdhui);
    v_jour := v_jour + ((r.jour_semaine - extract(isodow from v_jour)::integer + 7) % 7);
    while v_jour <= v_fin loop
      v_id := null;
      insert into public.commandes (client_id, point_de_vente_id, date_livraison, notes, cree_par, recurrente_id)
      values (r.client_id, r.point_de_vente_id, v_jour, r.notes, r.cree_par, r.id)
      on conflict (recurrente_id, date_livraison) where recurrente_id is not null do nothing
      returning id into v_id;

      if v_id is not null then
        insert into public.lignes_commande (commande_id, produit_id, quantite, prix_unitaire_ht, tva, note)
        select v_id, pr.id, l.quantite, pr.prix_ht, pr.tva, nullif(trim(l.note), '')
        from jsonb_to_recordset(r.lignes) as l (produit_id uuid, quantite numeric, note text)
        join public.produits pr on pr.id = l.produit_id
        where l.quantite > 0;
        v_nb := v_nb + 1;
      end if;
      v_jour := v_jour + 7;
    end loop;
  end loop;

  return v_nb;
end;
$$;

create or replace function public.creer_commande(
  p_id uuid,
  p_client_id uuid,
  p_date_livraison date,
  p_lignes jsonb,
  p_notes text default null,
  p_point_de_vente_id uuid default null,
  p_jours_semaine smallint[] default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role text := public.mon_role();
  v_pdv uuid;
  v_id uuid := coalesce(p_id, gen_random_uuid());
  v_lignes jsonb;
  v_jour smallint;
  v_premier boolean := true;
begin
  if v_role is null or v_role not in ('vendeur', 'admin', 'appareil') then
    raise exception 'Accès refusé' using errcode = '42501';
  end if;

  if v_role = 'vendeur' then
    v_pdv := public.mon_point_de_vente();
    if v_pdv is null then
      raise exception 'Aucun point de vente associé à ce compte' using errcode = 'P0001';
    end if;
  else
    v_pdv := p_point_de_vente_id;
    if v_role = 'appareil'
       and (v_pdv is null or not exists (select 1 from public.points_de_vente where id = v_pdv and actif)) then
      raise exception 'Choisissez une boutique' using errcode = 'P0001';
    end if;
  end if;

  if p_lignes is null or jsonb_typeof(p_lignes) <> 'array' or jsonb_array_length(p_lignes) = 0 then
    raise exception 'La commande est vide' using errcode = 'P0001';
  end if;

  -- Commande habituelle
  if p_jours_semaine is not null and cardinality(p_jours_semaine) > 0 then
    if exists (select 1 from public.commandes_recurrentes where id = v_id) then
      return v_id;
    end if;

    select jsonb_agg(jsonb_build_object(
      'produit_id', pr.id, 'quantite', l.quantite, 'note', left(nullif(trim(l.note), ''), 200)))
    into v_lignes
    from jsonb_to_recordset(p_lignes) as l (produit_id uuid, quantite numeric, note text)
    join public.produits pr on pr.id = l.produit_id
    where l.quantite > 0;
    if v_lignes is null then
      raise exception 'Aucun produit valide dans la commande' using errcode = 'P0001';
    end if;

    for v_jour in select distinct j from unnest(p_jours_semaine) as j where j between 1 and 7 order by 1 loop
      insert into public.commandes_recurrentes
        (id, client_id, point_de_vente_id, jour_semaine, lignes, notes, date_debut, cree_par)
      values (
        case when v_premier then v_id else gen_random_uuid() end,
        p_client_id, v_pdv, v_jour, v_lignes, nullif(trim(p_notes), ''), p_date_livraison, auth.uid()
      );
      v_premier := false;
    end loop;

    perform public.generer_recurrences(greatest(p_date_livraison, (now() at time zone 'Europe/Paris')::date) + 14);
    return v_id;
  end if;

  -- Commande ponctuelle
  if exists (select 1 from public.commandes where id = v_id) then
    return v_id;
  end if;

  insert into public.commandes (id, client_id, point_de_vente_id, date_livraison, notes, cree_par)
  values (v_id, p_client_id, v_pdv, p_date_livraison, nullif(trim(p_notes), ''), auth.uid());

  insert into public.lignes_commande (commande_id, produit_id, quantite, prix_unitaire_ht, tva, note)
  select v_id, pr.id, l.quantite, pr.prix_ht, pr.tva, left(nullif(trim(l.note), ''), 200)
  from jsonb_to_recordset(p_lignes) as l (produit_id uuid, quantite numeric, note text)
  join public.produits pr on pr.id = l.produit_id
  where l.quantite > 0;

  if not found then
    raise exception 'Aucun produit valide dans la commande' using errcode = 'P0001';
  end if;

  return v_id;
end;
$$;
