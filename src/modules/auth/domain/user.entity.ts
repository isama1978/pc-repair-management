import { UserRole } from '../../../shared/domain/user-role';
import { InvalidDomainValueException } from '../../../shared/domain/exceptions/invalid-domain-value.exception';

export interface UserData {
  email: string;
  fullName: string;
  role: UserRole;
}

export interface UserProps extends UserData {
  id?: string;
  passwordHash: string;
  isActive: boolean;
  createdAt?: Date;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** El email identifica a la cuenta sin importar mayúsculas. */
export const normalizeEmail = (email: string) => email.trim().toLowerCase();

const validEmail = (email: string): string => {
  const normalized = normalizeEmail(email ?? '');
  if (!EMAIL.test(normalized)) {
    throw new InvalidDomainValueException('INVALID_EMAIL');
  }
  return normalized;
};

const validName = (fullName: string): string => {
  if (!fullName?.trim()) {
    throw new InvalidDomainValueException('USER_NAME_REQUIRED');
  }
  return fullName.trim();
};

export class User {
  /** Para usuarios ya guardados. Los nuevos se crean con User.create(). */
  constructor(private props: UserProps) {}

  static create(data: UserData & { passwordHash: string }): User {
    return new User({
      ...data,
      email: validEmail(data.email),
      fullName: validName(data.fullName),
      isActive: true,
    });
  }

  /** Cambia solo los datos indicados. */
  update({ email, fullName, role }: Partial<UserData>): void {
    this.props = {
      ...this.props,
      ...(email !== undefined && { email: validEmail(email) }),
      ...(fullName !== undefined && { fullName: validName(fullName) }),
      ...(role !== undefined && { role }),
    };
  }

  changePassword(passwordHash: string): void {
    this.props.passwordHash = passwordHash;
  }

  activate(): void {
    this.props.isActive = true;
  }

  deactivate(): void {
    this.props.isActive = false;
  }

  get isActiveAdmin() {
    return this.isActive && this.role === UserRole.ADMIN;
  }

  get id() {
    return this.props.id;
  }
  get email() {
    return this.props.email;
  }
  get passwordHash() {
    return this.props.passwordHash;
  }
  get fullName() {
    return this.props.fullName;
  }
  get role() {
    return this.props.role;
  }
  get isActive() {
    return this.props.isActive;
  }
  get createdAt() {
    return this.props.createdAt;
  }
}
