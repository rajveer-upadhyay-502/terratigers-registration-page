export type ParticipantSex = 'Male' | 'Female' | 'Other';

export type RallyCategory = 'R1' | 'R2' | 'R3';

export type FuelType = 'Petrol' | 'Diesel' | 'EV' | 'Hybrid' | 'Other';

export type BloodGroup = 'A+' | 'A-' | 'B+' | 'B-' | 'O+' | 'O-' | 'AB+' | 'AB-';

export type RegistrationStatus =
  | 'PENDING_VERIFICATION'
  | 'APPROVED_PENDING_PAYMENT'
  | 'PAYMENT_PENDING_VERIFICATION'
  | 'CONFIRMED'
  | 'REJECTED';

export interface PaymentInfo {
  utrNumber: string;
  paymentScreenshotUrl?: string;
  paidAmount: number;
  paidAt: string;
}

export interface RegistrationRecord {
  id: string; // e.g., TT-2026-001
  createdAt: string;
  name: string;
  email: string;
  phone: string;
  age: number;
  sex: ParticipantSex;
  dob: string;
  bloodGroup: BloodGroup;
  medicalIssues: string;
  medication: string;
  emergencyContactName: string;
  emergencyContactRelation: string;
  emergencyContactNumber: string;

  // Vehicle Details
  vehicleName: string;
  vehiclePlateNumber: string;
  fuelType: FuelType;
  displacement: string;
  category: RallyCategory;

  // Documents
  drivingLicenseNumber: string;
  drivingLicenseFileUrl: string;
  insurancePolicyNumber: string;
  insuranceExpiryDate: string;
  insuranceFileUrl: string;

  // Workflow & Status
  status: RegistrationStatus;
  rejectionReason?: string;
  adminNotes?: string;
  verifiedAt?: string;

  // Payment
  paymentDetails?: PaymentInfo;
}

export interface RegistrationFormData {
  name: string;
  email: string;
  phone: string;
  age: string;
  sex: ParticipantSex;
  dob: string;
  bloodGroup: BloodGroup;
  medicalIssues: string;
  medication: string;
  emergencyContactName: string;
  emergencyContactRelation: string;
  emergencyContactNumber: string;

  vehicleName: string;
  vehiclePlateNumber: string;
  fuelType: FuelType;
  displacement: string;
  category: RallyCategory;

  drivingLicenseNumber: string;
  drivingLicenseFileBase64: string;
  drivingLicenseFileName: string;

  insurancePolicyNumber: string;
  insuranceExpiryDate: string;
  insuranceFileBase64: string;
  insuranceFileName: string;
}
