-- El contrato a revisar también puede venir en Word (.docx). El tipo es el de
-- MIME_WORD en supabase/functions/_shared/word.ts, que es quien lo lee.
update storage.buckets
set allowed_mime_types = array['application/pdf', 'image/*', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document']
where id = 'documentos';
