import React from "react";
import { useModal } from "../context/ModalContext";
import "./DossierModal.css";

export const DossierModal: React.FC = () => {
  const { modal, closeModal } = useModal();

  if (!modal.isOpen) return null;

  const handleConfirm = () => {
    modal.onConfirm?.();
  };

  const handleCancel = () => {
    modal.onCancel?.();
    closeModal();
  };

  return (
    <div className="modal-overlay" onClick={handleCancel}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        {modal.title && <div className="modal-title">{modal.title}</div>}
        <div className="modal-message">{modal.message}</div>
        <div className="modal-actions">
          {modal.type === "confirm" && (
            <>
              <button className="modal-btn modal-btn-cancel" onClick={handleCancel}>
                Cancel
              </button>
              <button className="modal-btn modal-btn-confirm" onClick={handleConfirm}>
                Confirm
              </button>
            </>
          )}
          {modal.type === "alert" && (
            <button className="modal-btn modal-btn-confirm" onClick={handleConfirm}>
              OK
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
