alter table public.class_resources
  add column resource_url text,
  alter column storage_path drop not null,
  alter column content_type drop not null,
  alter column byte_size drop not null,
  add constraint class_resources_source_check check (
    (resource_url is not null and storage_path is null and content_type is null and byte_size is null)
    or (resource_url is null and storage_path is not null and content_type is not null and byte_size is not null)
  ),
  add constraint class_resources_resource_url_check check (
    resource_url is null
    or (
      length(resource_url) <= 2048
      and resource_url ~* '^https://(drive[.]google[.]com|docs[.]google[.]com|mediafire[.]com|www[.]mediafire[.]com|mega[.]nz|www[.]mega[.]nz)(/|[?#])'
    )
  );

drop policy "Only class managers can share resources" on public.class_resources;
create policy "Class managers can share provider document links"
on public.class_resources for insert
to authenticated
with check (
  uploaded_by = (select auth.uid())
  and public.is_class_manager(class_id)
  and resource_url is not null
  and storage_path is null
);

drop policy "Class managers can upload class document files" on storage.objects;
