package server

import (
	"context"
	"github.com/modelcontextprotocol/go-sdk/mcp"
	"memona/internal/access"
	"memona/internal/memory"
)

type beginUploadInput struct {
	memory.Input
	ID               string `json:"id,omitempty" jsonschema:"Existing note ID for revision; omit to create. Content must be empty; append full content in chunks."`
	ExpectedRevision int    `json:"expected_revision,omitempty"`
}
type chunkUploadInput struct {
	UploadID string `json:"upload_id"`
	Offset   int64  `json:"offset" jsonschema:"Byte offset, exactly next_offset from preceding result. Retrying identical chunks at the same offset is safe."`
	Content  string `json:"content" jsonschema:"Complete UTF-8 text chunk, at most 65536 bytes. This is a transfer chunk, not a separate memory or a summary."`
}
type uploadIDInput struct {
	UploadID string `json:"upload_id"`
}
type fullContentReceipt struct {
	ID                string `json:"id"`
	Revision          int    `json:"revision"`
	ContentStoredFull bool   `json:"content_stored_full"`
}

func (a *App) authorizeUpload(ctx context.Context, k access.Key, token string) error {
	in, id, _, err := a.notes.UploadInputContext(ctx, k.ID, token)
	if err != nil {
		return err
	}
	if !k.Allows("write", in.Project) {
		return access.ErrDenied
	}
	if id != "" {
		if _, err := a.authorizedNoteContext(ctx, k, "write", id); err != nil {
			return err
		}
	}
	return a.authorizeMetadataContext(ctx, k, in)
}
func addUploadTools(requestCtx context.Context, s *mcp.Server, a *App, k access.Key) {
	toolContext(requestCtx, s, "begin_memory_upload", "Begin a full-content create/revision without a per-note size quota. Supply metadata and empty content, then append UTF-8 chunks and commit. Uploads are key-owned, process-local, at most eight active, expire after 30 minutes of inactivity. Nothing is saved as a memory until commit; never summarize to fit a chunk.", false, func(ctx context.Context, r *mcp.CallToolRequest, in beginUploadInput) (*mcp.CallToolResult, memory.UploadState, error) {
		if !k.Allows("write", in.Project) {
			return nil, memory.UploadState{}, access.ErrDenied
		}
		if in.ID != "" {
			if _, err := a.authorizedNoteContext(ctx, k, "write", in.ID); err != nil {
				return nil, memory.UploadState{}, err
			}
		}
		if err := a.authorizeMetadataContext(ctx, k, in.Input); err != nil {
			return nil, memory.UploadState{}, err
		}
		out, err := a.notes.BeginUploadContext(ctx, k.ID, in.ID, in.ExpectedRevision, in.Input)
		return nil, out, err
	})
	toolContext(requestCtx, s, "append_memory_upload", "Append a full-text transfer chunk. Use the returned byte next_offset. Identical chunk retries are safe; conflicting offsets fail. No memory is published until commit.", false, func(ctx context.Context, r *mcp.CallToolRequest, in chunkUploadInput) (*mcp.CallToolResult, memory.UploadState, error) {
		if err := a.authorizeUpload(ctx, k, in.UploadID); err != nil {
			return nil, memory.UploadState{}, err
		}
		out, err := a.notes.AppendUploadContext(ctx, k.ID, in.UploadID, in.Offset, in.Content)
		return nil, out, err
	})
	toolContext(requestCtx, s, "commit_memory_upload", "Validate and atomically save the complete uploaded Markdown as one memory revision. Returns a receipt, never a summary. Repeating a successful commit returns its receipt until upload expires. Check current state before retrying after an uncertain disk/fsync failure.", false, func(ctx context.Context, r *mcp.CallToolRequest, in uploadIDInput) (*mcp.CallToolResult, fullContentReceipt, error) {
		if err := a.authorizeUpload(ctx, k, in.UploadID); err != nil {
			return nil, fullContentReceipt{}, err
		}
		n, err := a.notes.CommitUploadContext(ctx, k.ID, in.UploadID, k.Actor())
		if err != nil {
			return nil, fullContentReceipt{}, publicMemoryError(err)
		}
		a.audit(k.Actor(), "memory.upload", n.ID)
		return nil, fullContentReceipt{n.ID, n.Revision, true}, nil
	})
	toolContext(requestCtx, s, "cancel_memory_upload", "Discard only this key-owned temporary upload. Does not delete or archive a memory, including a successfully committed memory.", false, func(ctx context.Context, r *mcp.CallToolRequest, in uploadIDInput) (*mcp.CallToolResult, struct{}, error) {
		return nil, struct{}{}, a.notes.CancelUploadContext(ctx, k.ID, in.UploadID)
	})
}
