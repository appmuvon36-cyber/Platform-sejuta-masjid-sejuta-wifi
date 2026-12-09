/** Badge-level status vocabularies shared by @sejuta/ui StatusBadge. */
export type CampaignStatus =
  | 'DRAFT'
  | 'UNDER_REVIEW'
  | 'APPROVED'
  | 'PUBLISHED'
  | 'COLLECTING'
  | 'TARGET_REACHED'
  | 'ISP_VALIDATION'
  | 'CUSTOMER_CONFIRMATION'
  | 'INSTALLATION'
  | 'ACTIVATION_PENDING'
  | 'ACTIVE'
  | 'RENEWAL_REVIEW'
  | 'RENEWED'
  | 'EXPIRED'
  | 'PAUSED'
  | 'CANCELLED';

export type MosqueVerificationStatus =
  | 'DRAFT'
  | 'UNDER_REVIEW'
  | 'APPROVED'
  | 'CHANGES_REQUIRED'
  | 'REJECTED';
