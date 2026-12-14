export type UserRole = 'REPORTER' | 'TECHNICIAN' | 'ADMIN';

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  nim: string | null;
  programStudy: string | null;
  phone: string | null;
  isActive: boolean;
  emailVerified: boolean;
}

export interface LoginPayload {
  identifier: string;
  password: string;
}

export interface RegisterPayload {
  name: string;
  nim: string;
  email: string;
  programStudy: string;
  phone?: string;
  password: string;
  confirmPassword: string;
}

export interface LoginResponse {
  token: string;
  user: AuthUser;
}

export interface ProfilePayload {
  name: string;
  programStudy: string;
  phone?: string;
}

export interface PasswordChangePayload {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

export interface StaffUser extends AuthUser {
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface CreateStaffPayload {
  name: string;
  email: string;
  role: 'TECHNICIAN' | 'ADMIN';
  password: string;
  programStudy?: string;
  phone?: string;
}

export const ROLE_LABELS: Record<UserRole, string> = {
  REPORTER: 'Pelapor',
  TECHNICIAN: 'Teknisi',
  ADMIN: 'Admin',
};
