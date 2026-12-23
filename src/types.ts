export const STAGE_OPTIONS = [
  'New',
  'Site Visit Scheduled',
  'Negotiation',
  'Booked',
  'Closed',
] as const;

export type LeadStage = (typeof STAGE_OPTIONS)[number];

export type StaffRole = 'Marketing' | 'Sales';

export interface StaffAccount {
  id: string;
  name: string;
  phone?: string;
  email?: string;
  role: StaffRole;
  loginId: string;
  pin: string;
  boundUid?: string;
  active?: boolean;
  createdAt: string;
}

export interface StaffLoginRecord {
  id: string;
  accountId: string;
  name: string;
  phone: string;
  role: StaffRole;
  loginId: string;
  userUid?: string;
  deviceLabel?: string;
  loggedInAt: string;
  loggedOutAt?: string;
  isActive: boolean;
}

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
  Stage?: LeadStage;
  'Next Follow Up'?: string;
  'Assigned To'?: string;
  'Best Time to Reach'?: string;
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
  staffAccounts: StaffAccount[];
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

export const BEST_TIME_OPTIONS = [
  'Morning (9 AM – 12 PM)',
  'Afternoon (12 – 4 PM)',
  'Evening (4 – 8 PM)',
  'Anytime',
] as const;

export const SOURCE_OPTIONS = [
  'Referral',
  'Social Media',
  'Walk-In',
  'Advertisement',
  'Broker',
  'Other',
] as const;
