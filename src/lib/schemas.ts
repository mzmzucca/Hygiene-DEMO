import { z } from 'zod';
import {
  ROLES, AREA_TYPES, AREA_SCORES, CONTRACT_TYPES,
  INSPECTION_FREQUENCIES, INSTALLATION_STATUSES,
} from './constants';

export const userCreateSchema = z.object({
  name: z.string().min(1),
  email: z.string().email(),
  password: z.string().min(8),
  role: z.enum(ROLES),
  language: z.string().default('en'),
});
export const userPatchSchema = z.object({
  name: z.string().min(1).optional(),
  role: z.enum(ROLES).optional(),
  active: z.boolean().optional(),
  language: z.string().optional(),
  password: z.string().min(8).optional(),
});

export const clientSchema = z.object({
  name: z.string().min(1),
  contactName: z.string().optional().nullable(),
  phone: z.string().optional().nullable(),
  email: z.string().email().optional().nullable(),
  notes: z.string().optional().nullable(),
});

export const siteSchema = z.object({
  clientId: z.string().min(1),
  name: z.string().min(1),
  address: z.string().optional().nullable(),
  city: z.string().optional().nullable(),
  latitude: z.number().optional().nullable(),
  longitude: z.number().optional().nullable(),
  inspectionFrequency: z.enum(INSPECTION_FREQUENCIES).default('MONTHLY'),
  notes: z.string().optional().nullable(),
});

export const areaSchema = z.object({
  siteId: z.string().min(1),
  name: z.string().min(1),
  type: z.enum(AREA_TYPES).default('OTHER'),
});

export const installationSchema = z.object({
  areaId: z.string().min(1),
  dispenserModelId: z.string().min(1),
  quantity: z.number().int().min(1).default(1),
  locationNote: z.string().optional().nullable(),
  installDate: z.string().optional().nullable(),
  status: z.enum(INSTALLATION_STATUSES).default('ACTIVE'),
  contractType: z.enum(CONTRACT_TYPES).default('NOT_SET'),
  contractStartDate: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
  assetTag: z.string().optional().nullable(),
});

export const dispenserSchema = z.object({
  code: z.string().min(1),
  name: z.string().min(1),
  categoryId: z.string().min(1),
  triggerType: z.string().min(1),
  hasBattery: z.boolean().default(false),
  hasCountdown: z.boolean().default(false),
});

export const consumableSchema = z.object({
  code: z.string().min(1),
  name: z.string().min(1),
  categoryId: z.string().min(1),
  unit: z.string().default('unit'),
});

export const aliasSchema = z.object({
  alias: z.string().min(1),
  dispenserModelId: z.string().min(1),
});

export const visitCreateSchema = z.object({
  siteId: z.string().min(1),
  assignedInspectorId: z.string().optional().nullable(),
  plannedDate: z.string().min(1),
  notes: z.string().optional().nullable(),
});
export const visitBulkSchema = z.object({
  siteIds: z.array(z.string()).min(1),
  assignedInspectorId: z.string().optional().nullable(),
  plannedDate: z.string().min(1),
});

export const areaScoreSchema = z.object({
  areaId: z.string().min(1),
  score: z.enum(AREA_SCORES),
  comment: z.string().optional().nullable(),
});
export const itemFlagSchema = z.object({
  installationId: z.string().min(1),
  note: z.string().min(1),
  photoPath: z.string().optional().nullable(),
});
export const readingSchema = z.object({
  installationId: z.string().min(1),
  batteryBars: z.number().int().min(0).max(3).optional().nullable(),
  daysRemaining: z.number().int().min(0).optional().nullable(),
});
export const replacementSchema = z.object({
  installationId: z.string().min(1),
  consumableModelId: z.string().min(1),
  quantity: z.number().int().min(1),
  note: z.string().optional().nullable(),
});

export const gpsPointSchema = z.object({
  lat: z.number(),
  lng: z.number(),
  accuracy: z.number().optional().nullable(),
});

export const inspectionSubmitSchema = z.object({
  areaScores: z.array(areaScoreSchema).min(1),
  itemFlags: z.array(itemFlagSchema).default([]),
  readings: z.array(readingSchema).default([]),
  replacements: z.array(replacementSchema).default([]),
  gps: gpsPointSchema,
});

export const reviewSchema = z.object({
  decision: z.enum(['APPROVED', 'REJECTED']),
  comment: z.string().optional().nullable(),
});
