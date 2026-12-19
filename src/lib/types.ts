import type { MembershipStatus, SaveTierKey, TicketKind, TicketStatus, Tier } from "./constants";

export type LedgerDTO = {
  id: string;
  labelKey: string;
  labelParams: Record<string, string>;
  points: number;
  createdAt: string;
};

export type VoucherDTO = {
  id: string;
  titleKey: string;
  code: string;
  used: boolean;
  createdAt: string;
};

export type TicketDTO = {
  publicId: string;
  kind: TicketKind;
  titleKey: string;
  titleParams: Record<string, string>;
  priceLabel: string;
  paid: boolean;
  locationKey: string;
  locationParams: Record<string, string>;
  customerLabel: string;
  customerSlug: string;
  status: TicketStatus;
  assignee: { id: string; name: string } | null;
  createdAt: string;
  updatedAt: string;
};

export type AnnualOfferDTO = {
  used: boolean;
  usedAt: string | null;
};

export type CustomerDTO = {
  slug: string;
  name: string;
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  smsConsent: boolean;
  plate: string;
  vehicleMake: string;
  vehicleColor: string;
  tier: Tier;
  enrolled: boolean;
  points: number;
  membershipStatus: MembershipStatus;
  planName: string;
  planPriceCents: number;
  singleWashPriceCents: number;
  monthlyWashes: number;
  dailyVisitAwarded: boolean;
  referralCode: string;
  fragranceScent: string;
  isParked: boolean;
  selectedBay: number;
  freeWashCode: string | null;
  lastRetentionNote: string;
  updatedAt: string;
  ledger: LedgerDTO[];
  vouchers: VoucherDTO[];
  tickets: TicketDTO[];
  annualOffers: Record<SaveTierKey, AnnualOfferDTO>;
};

export type CustomerSummary = {
  slug: string;
  name: string;
  phone: string;
  tier: Tier;
  enrolled: boolean;
  points: number;
  membershipStatus: MembershipStatus;
  plate: string;
  planName: string;
  planPriceCents: number;
  singleWashPriceCents: number;
  monthlyWashes: number;
  dailyVisitAwarded: boolean;
  annualOffers: Record<SaveTierKey, AnnualOfferDTO>;
};

export type StaffDTO = {
  id: string;
  name: string;
  role: string;
};

export type BayItemDTO = {
  id: string;
  key: string;
  label: string;
  status: string;
  note: string;
};

export type BayDTO = {
  id: string;
  bay: number;
  status: string;
  attendant: { id: string; name: string } | null;
  items: BayItemDTO[];
  tipCents: number;
};

export type NoticeDTO = {
  id: string;
  items: { key: string; label: string; note: string }[];
  createdAt: string;
};

export type RosterDTO = {
  id: string;
  name: string;
  role: string;
  active: boolean;
  clockedIn: boolean;
  hasCode: boolean;
  activeBays: number;
  tipCents: number;
};

export type FloorSessionDTO = BayDTO & { customerName: string; plate: string };

export type WashEventDTO = {
  id: string;
  type: string;
  message: string;
  createdAt: string;
  customerSlug: string | null;
};
