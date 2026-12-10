export const ROLES = ['ADMIN', 'CEO', 'SUPERVISOR', 'INSPECTOR'] as const;
export type Role = typeof ROLES[number];

export const VISIT_STATUSES = ['SCHEDULED','IN_PROGRESS','SUBMITTED','APPROVED','REJECTED','CANCELLED'] as const;
export const INSPECTION_STATUSES = ['IN_PROGRESS','SUBMITTED','APPROVED','REJECTED'] as const;
export const REVIEW_DECISIONS = ['APPROVED','REJECTED'] as const;
export const AREA_SCORES = ['GOOD','BAD','REFILL'] as const;
export const AREA_TYPES = ['TOILET','KITCHEN','LOBBY','OTHER'] as const;
export const INSTALLATION_STATUSES = ['ACTIVE','FAULTY','REMOVED'] as const;
export const CONTRACT_TYPES = ['FREE_ON_LOAN','RENTAL','NOT_SET'] as const;
export const INSPECTION_FREQUENCIES = ['WEEKLY','MONTHLY','AD_HOC','NONE'] as const;
export const ALERT_TYPES = ['LOW_BATTERY','REFILL_SOON'] as const;
export const ALERT_STATUSES = ['OPEN','ACKNOWLEDGED','RESOLVED'] as const;
export const NOTIFICATION_CHANNELS = ['IN_APP','EMAIL','WHATSAPP'] as const;
