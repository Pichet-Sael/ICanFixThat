import { useState, useCallback } from 'react';

export interface UseFormValidationOptions {
  idPrefix?: string;
  scrollBlock?: ScrollLogicalPosition;
  customScrollTarget?: (firstInvalidField: string) => HTMLElement | null;
}

export function useFormValidation(
  fieldOrder: string[] = [],
  options: UseFormValidationOptions = {}
) {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const { idPrefix = '', scrollBlock = 'center', customScrollTarget } = options;

  const clearError = useCallback((field: string) => {
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }, []);

  const clearAllErrors = useCallback(() => {
    setErrors({});
  }, []);

  const setFieldError = useCallback((field: string, errorMessage: string) => {
    setErrors((prev) => ({
      ...prev,
      [field]: errorMessage,
    }));
  }, []);

  const scrollToFirstError = useCallback(
    (fieldErrors: Record<string, string>) => {
      const firstField =
        fieldOrder.find((f) => fieldErrors[f]) || Object.keys(fieldErrors)[0];

      if (!firstField) return;

      let el: HTMLElement | null = null;

      if (customScrollTarget) {
        el = customScrollTarget(firstField);
      }

      if (!el) {
        const candidates = [
          idPrefix ? `${idPrefix}${firstField}` : '',
          `field-${firstField}`,
          `topic-field-${firstField}`,
          `user-field-${firstField}`,
          `task-field-${firstField}`,
          firstField,
        ].filter(Boolean);

        for (const candidate of candidates) {
          el = document.getElementById(candidate);
          if (el) break;
        }

        if (!el) {
          el = document.querySelector<HTMLElement>(`[name="${firstField}"]`);
        }
      }

      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: scrollBlock });
        if (['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON'].includes(el.tagName)) {
          el.focus();
        }
      }
    },
    [fieldOrder, idPrefix, scrollBlock, customScrollTarget]
  );

  const validate = useCallback(
    (rules: Record<string, string | false | null | undefined>): boolean => {
      const activeErrors: Record<string, string> = {};
      for (const [key, val] of Object.entries(rules)) {
        if (val) {
          activeErrors[key] = val;
        }
      }

      if (Object.keys(activeErrors).length > 0) {
        setErrors(activeErrors);
        scrollToFirstError(activeErrors);
        return false;
      }

      setErrors({});
      return true;
    },
    [scrollToFirstError]
  );

  return {
    errors,
    setErrors,
    clearError,
    clearAllErrors,
    setFieldError,
    validate,
    scrollToFirstError,
  };
}
