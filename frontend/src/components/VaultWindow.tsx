import React from "react";
import ReactDOM from "react-dom";
import type { VaultItem, VaultFormState } from "../types/project";
import "./VaultWindow.css";

export const VAULT_CATEGORY_SUBTYPE_MAP: Record<string, string[]> = {
  audio: ["final-audio", "release-master"],
  visual: ["visual-concept", "storyboard", "cover-art", "thumbnail"],
  video: ["final-video", "rollout-clip"],
  document: ["metadata-doc", "track-description", "lyrics-doc", "platform-copy"],
  source: ["project-source", "drive-folder"],
};

export const VAULT_CATEGORIES = Object.keys(VAULT_CATEGORY_SUBTYPE_MAP);

// ─── Shared props ──────────────────────────────────────────────────────────────

export interface VaultPanelContentProps {
  vaultForm: VaultFormState;
  setVaultForm: React.Dispatch<React.SetStateAction<VaultFormState>>;
  editingVaultId: string | null;
  vaultFilterCategory: string;
  setVaultFilterCategory: (v: string) => void;
  vaultFilterSubtype: string;
  setVaultFilterSubtype: (v: string) => void;
  filteredVaultItems: VaultItem[];
  vaultLoading: boolean;
  vaultError: string | null;
  uniqueCategories: string[];
  uniqueSubtypes: string[];
  onSubmit: (e: React.FormEvent) => void;
  onStartEdit: (item: VaultItem) => void;
  onRemove: (item: VaultItem) => void;
  onResetForm: () => void;
}

// ─── VaultPanelContent ─────────────────────────────────────────────────────────
// Pure renderer — used by both the inline workspace panel and VaultWindow.

export const VaultPanelContent: React.FC<VaultPanelContentProps> = ({
  vaultForm,
  setVaultForm,
  editingVaultId,
  vaultFilterCategory,
  setVaultFilterCategory,
  vaultFilterSubtype,
  setVaultFilterSubtype,
  filteredVaultItems,
  vaultLoading,
  vaultError,
  uniqueCategories,
  uniqueSubtypes,
  onSubmit,
  onStartEdit,
  onRemove,
  onResetForm,
}) => (
  <>
    <form className="vault-form" onSubmit={onSubmit}>
      <select
        value={vaultForm.category}
        onChange={(e) => {
          const nextCategory = e.target.value;
          const nextSubtype = VAULT_CATEGORY_SUBTYPE_MAP[nextCategory][0];
          setVaultForm((prev) => ({ ...prev, category: nextCategory, subtype: nextSubtype }));
        }}
        required
      >
        {VAULT_CATEGORIES.map((value) => (
          <option key={value} value={value}>
            {value}
          </option>
        ))}
      </select>
      <select
        value={vaultForm.subtype}
        onChange={(e) => setVaultForm((prev) => ({ ...prev, subtype: e.target.value }))}
        required
      >
        {(VAULT_CATEGORY_SUBTYPE_MAP[vaultForm.category] || []).map((value) => (
          <option key={value} value={value}>
            {value}
          </option>
        ))}
      </select>
      <input
        value={vaultForm.name}
        onChange={(e) => setVaultForm((prev) => ({ ...prev, name: e.target.value }))}
        placeholder="Name"
        required
      />
      <input
        value={vaultForm.source}
        onChange={(e) => setVaultForm((prev) => ({ ...prev, source: e.target.value }))}
        placeholder="Source"
      />
      <input
        value={vaultForm.url}
        onChange={(e) => setVaultForm((prev) => ({ ...prev, url: e.target.value }))}
        placeholder="URL"
      />
      <input
        value={vaultForm.tags}
        onChange={(e) => setVaultForm((prev) => ({ ...prev, tags: e.target.value }))}
        placeholder="Tags (comma-separated)"
      />
      <textarea
        value={vaultForm.description}
        onChange={(e) => setVaultForm((prev) => ({ ...prev, description: e.target.value }))}
        placeholder="Description"
        rows={2}
      />
      <div className="vault-form-actions">
        <button type="submit">{editingVaultId ? "Update Item" : "Add Item"}</button>
        {editingVaultId ? (
          <button type="button" onClick={onResetForm}>
            Cancel Edit
          </button>
        ) : null}
      </div>
    </form>

    <div className="vault-filters">
      <select
        value={vaultFilterCategory}
        onChange={(e) => setVaultFilterCategory(e.target.value)}
      >
        <option value="">All categories</option>
        {uniqueCategories.map((value) => (
          <option key={value} value={value}>
            {value}
          </option>
        ))}
      </select>
      <select
        value={vaultFilterSubtype}
        onChange={(e) => setVaultFilterSubtype(e.target.value)}
      >
        <option value="">All subtypes</option>
        {uniqueSubtypes.map((value) => (
          <option key={value} value={value}>
            {value}
          </option>
        ))}
      </select>
    </div>

    {vaultLoading ? <p className="vault-status">Loading vault...</p> : null}
    {vaultError ? <p className="vault-status vault-error">{vaultError}</p> : null}

    <div className="vault-list">
      {filteredVaultItems.length === 0 ? (
        <p className="vault-status">No vault items yet.</p>
      ) : (
        filteredVaultItems.map((item) => (
          <div key={item.id} className="vault-item">
            <div className="vault-item-main">
              <div className="vault-item-title">{item.name}</div>
              <div className="vault-item-meta">
                {item.category}
                {item.subtype ? ` / ${item.subtype}` : ""}
                {item.source ? ` / ${item.source}` : ""}
              </div>
              {item.description ? (
                <div className="vault-item-description">{item.description}</div>
              ) : null}
              {item.tags?.length ? (
                <div className="vault-item-tags">Tags: {item.tags.join(", ")}</div>
              ) : null}
            </div>
            <div className="vault-item-actions">
              {item.url ? (
                <a href={item.url} target="_blank" rel="noreferrer">
                  Open Link
                </a>
              ) : null}
              <button type="button" onClick={() => onStartEdit(item)}>
                Edit
              </button>
              <button type="button" onClick={() => onRemove(item)}>
                Delete
              </button>
            </div>
          </div>
        ))
      )}
    </div>
  </>
);

// ─── VaultWindow ───────────────────────────────────────────────────────────────
// Floating portal overlay wrapping VaultPanelContent. State lives in ProjectCard.

export interface VaultWindowProps extends VaultPanelContentProps {
  projectTitle: string;
  onClose: () => void;
  onRefresh: () => void;
}

export const VaultWindow: React.FC<VaultWindowProps> = ({
  projectTitle,
  onClose,
  onRefresh,
  ...contentProps
}) => {
  return ReactDOM.createPortal(
    <div className="vault-window" role="dialog" aria-label={`Vault — ${projectTitle}`}>
      <div className="vault-window-header">
        <div className="vault-window-title">
          <span className="vault-window-icon">⧉</span>
          <div>
            <p className="vault-window-label">Vault</p>
            <h4>{projectTitle}</h4>
          </div>
        </div>
        <div className="vault-window-controls">
          <button
            type="button"
            className="vault-window-refresh"
            onClick={onRefresh}
            title="Refresh vault"
          >
            ↻
          </button>
          <button
            type="button"
            className="vault-window-close"
            onClick={onClose}
            aria-label="Close vault window"
          >
            ✕
          </button>
        </div>
      </div>
      <div className="vault-window-body">
        <VaultPanelContent {...contentProps} />
      </div>
    </div>,
    document.body
  );
};
