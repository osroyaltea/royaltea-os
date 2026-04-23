import React from "react";
import { PROJECT_TEMPLATES, type ProjectTemplate } from "../../types/project";
import "./TemplatePicker.css";

interface TemplatePickerProps {
  value: ProjectTemplate;
  onChange: (template: ProjectTemplate) => void;
  disabled?: boolean;
  inputId?: string;
  label?: string;
}

export const TemplatePicker: React.FC<TemplatePickerProps> = ({
  value,
  onChange,
  disabled = false,
  inputId,
  label = "Template",
}) => {
  const activeTemplate =
    PROJECT_TEMPLATES.find((template) => template.value === value) ?? PROJECT_TEMPLATES[0];

  return (
    <div className="template-picker">
      <div className="template-picker__header">
        <label className="template-picker__label" htmlFor={inputId}>
          {label}
        </label>
        <div className="template-picker__active-description" id={inputId}>
          {activeTemplate.description}
        </div>
      </div>

      <div className="template-picker__grid" role="radiogroup" aria-label={label}>
        {PROJECT_TEMPLATES.map((template) => {
          const isActive = template.value === value;
          return (
            <button
              key={template.value}
              type="button"
              className={`template-picker__option ${isActive ? "is-active" : ""}`}
              onClick={() => onChange(template.value)}
              disabled={disabled}
              aria-pressed={isActive}
            >
              <span className="template-picker__option-title">{template.label}</span>
              <span className="template-picker__option-description">{template.description}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};