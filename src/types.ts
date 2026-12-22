export const STAGE_OPTIONS = [
  'New',
  'Site Visit Scheduled',
  'Negotiation',
  'Booked',
  'Closed',
] as const;

export type LeadStage = (typeof STAGE_OPTIONS)[number];

export interface Lead {
  ID: string;
  Date: string;
  'Full Name': string;
  'Mobile No': string;
  Email: string;
  Address: string;
  'Interested In': string;
  'Preferred Budget': string;
  'Preferred Plot Size': string;
  'Planning To Buy': string;
  Purpose: string;
  Source: string;
  'Other Source': string;
  'CP Name': string;
  'CP Contact': string;
  'CP Firm': string;
  'Called Back': boolean;
  'No Answer': boolean;
  'Follow Up Notes': string;
  'Last Updated': string;
  // Extended CRM fields
  Stage?: LeadStage;
  'Next Follow Up'?: string;
  'Assigned To'?: string;
}

export type LeadDraft = Omit<Lead, 'ID' | 'Last Updated'> & {
  ID?: string;
  'Last Updated'?: string;
};

export interface ActivityEntry {
  id: string;
  timestamp: string;
  action: string;
  actor?: string;
}

export interface AppSettings {
  adminPin: string;
  ownerWhatsapp: string;
  brochureUrl: string;
  floorPlanUrl: string;
  locationPinUrl: string;
  whatsappTemplate: string;
  staffMembers: string[];
}

export type AppTab = 'inquiry' | 'followup' | 'admin';

export type FollowUpStatusFilter =
  | 'All Statuses'
  | 'Due Today'
  | 'Overdue'
  | 'Pending Call'
  | 'Called Back'
  | 'No Answer'
  | LeadStage;

export const INTEREST_OPTIONS = ['Shop', 'Office'] as const;

export const TIMELINE_OPTIONS = [
  'Immediately',
  '1 - 3 Months',
  '3 - 6 Months',
  'Beyond 6 Months',
] as const;

export const PURPOSE_OPTIONS = ['Personal Use', 'Investment'] as const;

export const SOURCE_OPTIONS = [
  'Referral',
  'Social Media',
  'Walk-In',
  'Advertisement',
  'Broker',
  'Other',
] as const;
