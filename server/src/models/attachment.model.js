'use strict';

function toAttachmentResponse(row) {
  if (!row) return null;
  return {
    id: row.id,
    ticketId: row.ticket_id,
    commentId: row.comment_id,
    uploaderId: row.uploader_id,
    uploaderName: row.uploader_name,
    originalName: row.original_name,
    mimeType: row.mime_type,
    sizeBytes: row.size_bytes,
    downloadUrl: `/attachments/${row.id}/download`,
    createdAt: row.created_at,
  };
}

module.exports = { toAttachmentResponse };
