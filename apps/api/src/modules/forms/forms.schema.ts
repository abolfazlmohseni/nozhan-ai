import { BadRequestException } from '@nestjs/common';
import type { ApiFieldError } from '../../common/http/api-exception.filter.js';

export const FORM_FIELD_TYPES = [
  'TEXT',
  'TEXTAREA',
  'NUMBER',
  'PHONE',
  'EMAIL',
  'URL',
  'SELECT',
  'MULTI_SELECT',
  'BOOLEAN',
  'DATE',
  'ASSET',
  'REPEATABLE_GROUP',
] as const;

export type FormFieldType = (typeof FORM_FIELD_TYPES)[number];
export type CustomerTypeValue = 'INDIVIDUAL' | 'ORGANIZATION';

export interface FormFieldOption {
  value: string;
  label: string;
}

export interface FormFieldDependency {
  fieldKey: string;
  operator: 'equals' | 'not_equals' | 'in' | 'filled';
  value?: unknown;
}

export interface FormFieldValidation {
  minLength?: number;
  maxLength?: number;
  min?: number;
  max?: number;
}

export interface FormFieldSchema {
  key: string;
  label: string;
  type: FormFieldType;
  section?: string;
  required: boolean;
  options?: FormFieldOption[];
  customerTypes?: CustomerTypeValue[];
  industries?: string[];
  dependsOn?: FormFieldDependency;
  validation?: FormFieldValidation;
  subFields?: FormFieldSchema[];
  contractParameterKey?: string;
  sortOrder: number;
}

const KEY_RE = /^[a-z][a-z0-9_]{1,63}$/;
const CONTRACT_PARAM_KEY_RE = /^[a-zA-Z][a-zA-Z0-9_]{1,60}$/;
const INDUSTRY_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SECRET_KEY_RE = /(?:password|passwd|secret|private_key|api_key|access_token|refresh_token)/i;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const IRAN_PHONE_RE = /^(?:09\d{9}|\+989\d{9}|989\d{9})$/;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function validateCustomerTypesFilter(raw: unknown): CustomerTypeValue[] {
  if (raw === undefined || raw === null) return [];
  if (!Array.isArray(raw) || raw.length > 2) throw new BadRequestException('INVALID_FORM_CUSTOMER_TYPES');
  const unique = new Set<CustomerTypeValue>();
  for (const item of raw) {
    if (item !== 'INDIVIDUAL' && item !== 'ORGANIZATION') {
      throw new BadRequestException('INVALID_FORM_CUSTOMER_TYPES');
    }
    unique.add(item);
  }
  return [...unique];
}

export function validateIndustriesFilter(raw: unknown): string[] {
  if (raw === undefined || raw === null) return [];
  if (!Array.isArray(raw) || raw.length > 50) throw new BadRequestException('INVALID_FORM_INDUSTRIES');
  const unique = new Set<string>();
  for (const item of raw) {
    if (typeof item !== 'string' || item.length > 100 || !INDUSTRY_RE.test(item.trim())) {
      throw new BadRequestException('INVALID_FORM_INDUSTRIES');
    }
    unique.add(item.trim());
  }
  return [...unique];
}

export function validateFormFields(raw: unknown, allowRepeatable = true): FormFieldSchema[] {
  if (!Array.isArray(raw) || raw.length < 1 || raw.length > 150) {
    throw new BadRequestException('INVALID_FORM_FIELDS');
  }

  const seenKeys = new Set<string>();
  const fields: FormFieldSchema[] = [];

  for (let index = 0; index < raw.length; index++) {
    const item = raw[index];
    if (!isRecord(item)) throw new BadRequestException('INVALID_FORM_FIELD');

    const key = typeof item.key === 'string' ? item.key.trim() : '';
    if (!KEY_RE.test(key) || seenKeys.has(key)) throw new BadRequestException('INVALID_FORM_FIELD_KEY');
    if (SECRET_KEY_RE.test(key)) throw new BadRequestException('SECRETS_NOT_ALLOWED_IN_FORM_FIELDS');
    seenKeys.add(key);

    const label = typeof item.label === 'string' ? item.label.trim() : '';
    if (!label || label.length > 200) throw new BadRequestException('INVALID_FORM_FIELD_LABEL');

    const type = item.type;
    if (typeof type !== 'string' || !(FORM_FIELD_TYPES as readonly string[]).includes(type)) {
      throw new BadRequestException('INVALID_FORM_FIELD_TYPE');
    }
    const fieldType = type as FormFieldType;
    if (fieldType === 'REPEATABLE_GROUP' && !allowRepeatable) {
      throw new BadRequestException('NESTED_REPEATABLE_GROUP_NOT_ALLOWED');
    }

    const required = item.required === undefined ? false : item.required;
    if (typeof required !== 'boolean') throw new BadRequestException('INVALID_FORM_FIELD_REQUIRED');

    let section: string | undefined;
    if (item.section !== undefined && item.section !== null) {
      if (typeof item.section !== 'string' || !item.section.trim() || item.section.length > 100) {
        throw new BadRequestException('INVALID_FORM_FIELD_SECTION');
      }
      section = item.section.trim();
    }

    let options: FormFieldOption[] | undefined;
    if (fieldType === 'SELECT' || fieldType === 'MULTI_SELECT') {
      if (!Array.isArray(item.options) || item.options.length < 1 || item.options.length > 100) {
        throw new BadRequestException('INVALID_FORM_FIELD_OPTIONS');
      }
      const optionValues = new Set<string>();
      options = item.options.map(opt => {
        if (!isRecord(opt) || typeof opt.value !== 'string' || !opt.value.trim() || opt.value.length > 100 || typeof opt.label !== 'string' || !opt.label.trim() || opt.label.length > 200) {
          throw new BadRequestException('INVALID_FORM_FIELD_OPTIONS');
        }
        const val = opt.value.trim();
        if (optionValues.has(val)) throw new BadRequestException('DUPLICATE_FORM_FIELD_OPTION');
        optionValues.add(val);
        return { value: val, label: opt.label.trim() };
      });
    }

    let subFields: FormFieldSchema[] | undefined;
    if (fieldType === 'REPEATABLE_GROUP') {
      subFields = validateFormFields(item.subFields, false);
    }

    const customerTypes = item.customerTypes !== undefined ? validateCustomerTypesFilter(item.customerTypes) : undefined;
    const industries = item.industries !== undefined ? validateIndustriesFilter(item.industries) : undefined;

    let dependsOn: FormFieldDependency | undefined;
    if (item.dependsOn !== undefined && item.dependsOn !== null) {
      if (!isRecord(item.dependsOn) || typeof item.dependsOn.fieldKey !== 'string' || !KEY_RE.test(item.dependsOn.fieldKey)) {
        throw new BadRequestException('INVALID_FORM_DEPENDENCY');
      }
      const operator = item.dependsOn.operator;
      if (operator !== 'equals' && operator !== 'not_equals' && operator !== 'in' && operator !== 'filled') {
        throw new BadRequestException('INVALID_FORM_DEPENDENCY');
      }
      if (operator === 'in' && !Array.isArray(item.dependsOn.value)) {
        throw new BadRequestException('INVALID_FORM_DEPENDENCY');
      }
      dependsOn = {
        fieldKey: item.dependsOn.fieldKey,
        operator,
        ...(item.dependsOn.value !== undefined ? { value: item.dependsOn.value } : {}),
      };
    }

    let validation: FormFieldValidation | undefined;
    if (item.validation !== undefined && item.validation !== null) {
      if (!isRecord(item.validation)) throw new BadRequestException('INVALID_FORM_FIELD_VALIDATION');
      validation = {};
      for (const k of ['minLength', 'maxLength', 'min', 'max'] as const) {
        if (item.validation[k] !== undefined) {
          if (typeof item.validation[k] !== 'number' || !Number.isFinite(item.validation[k])) {
            throw new BadRequestException('INVALID_FORM_FIELD_VALIDATION');
          }
          validation[k] = item.validation[k];
        }
      }
    }

    const sortOrder = item.sortOrder === undefined ? index : item.sortOrder;
    if (!Number.isSafeInteger(sortOrder) || (sortOrder as number) < 0 || (sortOrder as number) > 100_000) {
      throw new BadRequestException('INVALID_FORM_FIELD_SORT_ORDER');
    }

    let contractParameterKey: string | undefined;
    if (item.contractParameterKey !== undefined && item.contractParameterKey !== null && item.contractParameterKey !== '') {
      if (fieldType === 'REPEATABLE_GROUP' || fieldType === 'ASSET') {
        throw new BadRequestException('CONTRACT_PARAMETER_MAPPING_UNSUPPORTED_FOR_FIELD_TYPE');
      }
      if (typeof item.contractParameterKey !== 'string' || !CONTRACT_PARAM_KEY_RE.test(item.contractParameterKey.trim()) || SECRET_KEY_RE.test(item.contractParameterKey)) {
        throw new BadRequestException('INVALID_CONTRACT_PARAMETER_KEY');
      }
      contractParameterKey = item.contractParameterKey.trim();
    }

    fields.push({
      key,
      label,
      type: fieldType,
      ...(section ? { section } : {}),
      required,
      ...(options ? { options } : {}),
      ...(customerTypes && customerTypes.length ? { customerTypes } : {}),
      ...(industries && industries.length ? { industries } : {}),
      ...(dependsOn ? { dependsOn } : {}),
      ...(validation ? { validation } : {}),
      ...(subFields ? { subFields } : {}),
      ...(contractParameterKey ? { contractParameterKey } : {}),
      sortOrder: sortOrder as number,
    });
  }

  assertAcyclicDependencies(fields);
  return fields.sort((a, b) => a.sortOrder - b.sortOrder);
}

function assertAcyclicDependencies(fields: FormFieldSchema[]): void {
  const byKey = new Map(fields.map(f => [f.key, f]));
  for (const field of fields) {
    if (!field.dependsOn) continue;
    if (!byKey.has(field.dependsOn.fieldKey)) {
      throw new BadRequestException('FORM_DEPENDENCY_TARGET_NOT_FOUND');
    }
    const visited = new Set<string>([field.key]);
    let current: FormFieldSchema | undefined = byKey.get(field.dependsOn.fieldKey);
    while (current) {
      if (visited.has(current.key)) {
        throw new BadRequestException('FORM_CIRCULAR_DEPENDENCY');
      }
      visited.add(current.key);
      current = current.dependsOn ? byKey.get(current.dependsOn.fieldKey) : undefined;
    }
  }
}

export function matchesTargeting(
  customerTypes: unknown,
  industries: unknown,
  context: { customerType: CustomerTypeValue; industry: string | null },
): boolean {
  const types = Array.isArray(customerTypes) ? customerTypes.filter((v): v is string => typeof v === 'string') : [];
  if (types.length > 0 && !types.includes(context.customerType)) return false;

  const allowedIndustries = Array.isArray(industries) ? industries.filter((v): v is string => typeof v === 'string') : [];
  if (allowedIndustries.length > 0) {
    if (!context.industry || !allowedIndustries.includes(context.industry)) return false;
  }
  return true;
}

export function filterFieldsForContext(
  fields: FormFieldSchema[],
  context: { customerType: CustomerTypeValue; industry: string | null },
): FormFieldSchema[] {
  return fields
    .filter(field => matchesTargeting(field.customerTypes, field.industries, context))
    .map(field => (field.subFields ? { ...field, subFields: filterFieldsForContext(field.subFields, context) } : field));
}

function isDependencySatisfied(dep: FormFieldDependency, values: Record<string, unknown>): boolean {
  const target = values[dep.fieldKey];
  switch (dep.operator) {
    case 'filled':
      return target !== undefined && target !== null && target !== '' && (!Array.isArray(target) || target.length > 0);
    case 'equals':
      return target === dep.value;
    case 'not_equals':
      return target !== dep.value;
    case 'in':
      return Array.isArray(dep.value) && dep.value.includes(target);
  }
}

export function validateSubmissionValues(
  allFields: FormFieldSchema[],
  rawValues: unknown,
  mode: 'DRAFT' | 'SUBMIT',
  context: { customerType: CustomerTypeValue; industry: string | null },
): Record<string, unknown> {
  if (!isRecord(rawValues)) {
    throw new BadRequestException({ code: 'INVALID_FORM_VALUES', message: 'Form values must be a JSON object.', fieldErrors: [] });
  }

  const effectiveFields = filterFieldsForContext(allFields, context);
  const allowedKeys = new Set(effectiveFields.map(f => f.key));
  const fieldErrors: ApiFieldError[] = [];

  for (const key of Object.keys(rawValues)) {
    if (!allowedKeys.has(key)) {
      fieldErrors.push({ field: key, code: 'UNKNOWN_FIELD' });
    }
  }

  const cleaned: Record<string, unknown> = {};

  for (const field of effectiveFields) {
    const active = field.dependsOn ? isDependencySatisfied(field.dependsOn, rawValues) : true;
    const val = rawValues[field.key];
    const isEmpty = val === undefined || val === null || val === '' || (Array.isArray(val) && val.length === 0);

    if (!active) continue;

    if (isEmpty) {
      if (mode === 'SUBMIT' && field.required) {
        fieldErrors.push({ field: field.key, code: 'REQUIRED' });
      }
      continue;
    }

    const validated = validateFieldValue(field, val, mode, fieldErrors, field.key);
    if (validated !== undefined) {
      cleaned[field.key] = validated;
    }
  }

  if (fieldErrors.length > 0) {
    throw new BadRequestException({
      code: 'FORM_VALIDATION_FAILED',
      message: 'Form submission validation failed.',
      fieldErrors,
    });
  }

  return cleaned;
}

function validateFieldValue(
  field: FormFieldSchema,
  value: unknown,
  mode: 'DRAFT' | 'SUBMIT',
  errors: ApiFieldError[],
  fieldPath: string,
): unknown {
  switch (field.type) {
    case 'TEXT':
    case 'TEXTAREA':
    case 'ASSET': {
      if (typeof value !== 'string') {
        errors.push({ field: fieldPath, code: 'INVALID_STRING' });
        return undefined;
      }
      const trimmed = value.trim();
      const maxLen = field.validation?.maxLength ?? (field.type === 'TEXTAREA' ? 10_000 : 500);
      if (field.validation?.minLength !== undefined && trimmed.length < field.validation.minLength) {
        errors.push({ field: fieldPath, code: 'TOO_SHORT' });
      }
      if (trimmed.length > maxLen) {
        errors.push({ field: fieldPath, code: 'TOO_LONG' });
      }
      return trimmed;
    }
    case 'NUMBER': {
      if (typeof value !== 'number' || !Number.isFinite(value)) {
        errors.push({ field: fieldPath, code: 'INVALID_NUMBER' });
        return undefined;
      }
      if (field.validation?.min !== undefined && value < field.validation.min) {
        errors.push({ field: fieldPath, code: 'BELOW_MIN' });
      }
      if (field.validation?.max !== undefined && value > field.validation.max) {
        errors.push({ field: fieldPath, code: 'ABOVE_MAX' });
      }
      return value;
    }
    case 'BOOLEAN': {
      if (typeof value !== 'boolean') {
        errors.push({ field: fieldPath, code: 'INVALID_BOOLEAN' });
        return undefined;
      }
      return value;
    }
    case 'PHONE': {
      if (typeof value !== 'string' || !IRAN_PHONE_RE.test(value.trim())) {
        errors.push({ field: fieldPath, code: 'INVALID_PHONE' });
        return undefined;
      }
      return value.trim();
    }
    case 'EMAIL': {
      if (typeof value !== 'string' || value.length > 254 || !EMAIL_RE.test(value.trim())) {
        errors.push({ field: fieldPath, code: 'INVALID_EMAIL' });
        return undefined;
      }
      return value.trim();
    }
    case 'URL': {
      if (typeof value !== 'string' || value.length > 2048) {
        errors.push({ field: fieldPath, code: 'INVALID_URL' });
        return undefined;
      }
      try {
        const parsed = new URL(value.trim());
        if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
          errors.push({ field: fieldPath, code: 'INVALID_URL' });
          return undefined;
        }
        return parsed.toString();
      } catch {
        errors.push({ field: fieldPath, code: 'INVALID_URL' });
        return undefined;
      }
    }
    case 'DATE': {
      if (typeof value !== 'string' || !ISO_DATE_RE.test(value.trim())) {
        errors.push({ field: fieldPath, code: 'INVALID_DATE' });
        return undefined;
      }
      return value.trim();
    }
    case 'SELECT': {
      const validSet = new Set((field.options ?? []).map(o => o.value));
      if (typeof value !== 'string' || !validSet.has(value)) {
        errors.push({ field: fieldPath, code: 'INVALID_OPTION' });
        return undefined;
      }
      return value;
    }
    case 'MULTI_SELECT': {
      const validSet = new Set((field.options ?? []).map(o => o.value));
      if (!Array.isArray(value) || value.length > 100 || !value.every(v => typeof v === 'string' && validSet.has(v))) {
        errors.push({ field: fieldPath, code: 'INVALID_OPTIONS' });
        return undefined;
      }
      return [...new Set(value)];
    }
    case 'REPEATABLE_GROUP': {
      if (!Array.isArray(value) || value.length > 100) {
        errors.push({ field: fieldPath, code: 'INVALID_GROUP_ARRAY' });
        return undefined;
      }
      const subFields = field.subFields ?? [];
      const subKeys = new Set(subFields.map(sf => sf.key));
      return value.map((entry, idx) => {
        if (!isRecord(entry)) {
          errors.push({ field: `${fieldPath}[${idx}]`, code: 'INVALID_GROUP_ITEM' });
          return {};
        }
        for (const k of Object.keys(entry)) {
          if (!subKeys.has(k)) errors.push({ field: `${fieldPath}[${idx}].${k}`, code: 'UNKNOWN_FIELD' });
        }
        const itemOut: Record<string, unknown> = {};
        for (const sf of subFields) {
          const sfVal = entry[sf.key];
          const sfEmpty = sfVal === undefined || sfVal === null || sfVal === '' || (Array.isArray(sfVal) && sfVal.length === 0);
          if (sfEmpty) {
            if (mode === 'SUBMIT' && sf.required) {
              errors.push({ field: `${fieldPath}[${idx}].${sf.key}`, code: 'REQUIRED' });
            }
            continue;
          }
          const validatedSub = validateFieldValue(sf, sfVal, mode, errors, `${fieldPath}[${idx}].${sf.key}`);
          if (validatedSub !== undefined) itemOut[sf.key] = validatedSub;
        }
        return itemOut;
      });
    }
  }
}

export function extractContractParameterMappings(
  fields: readonly FormFieldSchema[],
  values: Record<string, unknown>,
): Record<string, unknown> {
  const mapped: Record<string, unknown> = {};
  for (const field of fields) {
    if (!field.contractParameterKey) continue;
    const val = values[field.key];
    if (val === undefined || val === null || val === '') continue;
    mapped[field.contractParameterKey] = val;
  }
  return mapped;
}
