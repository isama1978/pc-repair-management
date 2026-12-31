import { InvalidDomainValueException } from '../../../shared/domain/exceptions/invalid-domain-value.exception';

export interface ClientData {
  fullname: string;
  phone: string;
  dni: string;
  email?: string | null;
  address?: string | null;
  notes?: string | null;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const REQUIRED = {
  fullname: 'CLIENT_NAME_REQUIRED',
  phone: 'CLIENT_PHONE_REQUIRED',
  dni: 'CLIENT_DNI_REQUIRED',
} as const;

/** Valida solo los datos presentes, para poder usarla también al editar. */
const ensureValid = (data: Partial<ClientData>) => {
  for (const field of ['fullname', 'phone', 'dni'] as const) {
    if (field in data && !data[field]?.trim()) {
      throw new InvalidDomainValueException(REQUIRED[field]);
    }
  }
  if (data.email != null && !EMAIL.test(data.email)) {
    throw new InvalidDomainValueException('INVALID_EMAIL');
  }
};

export class Client {
  /** Para clientes ya guardados. No valida: puede haber datos anteriores a las reglas. */
  constructor(
    public readonly id: string | undefined,
    private data: ClientData,
  ) {}

  static create(data: ClientData): Client {
    // Nombrar los obligatorios hace que también se validen si faltan.
    const { fullname, phone, dni } = data;
    ensureValid({ ...data, fullname, phone, dni });
    return new Client(undefined, { ...data });
  }

  /** Cambia solo los datos indicados. */
  update(changes: Partial<ClientData>): void {
    const defined = Object.fromEntries(
      Object.entries(changes).filter(([, value]) => value !== undefined),
    ) as Partial<ClientData>;
    ensureValid(defined);
    this.data = { ...this.data, ...defined };
  }

  get fullname() {
    return this.data.fullname;
  }
  get phone() {
    return this.data.phone;
  }
  get dni() {
    return this.data.dni;
  }
  get email() {
    return this.data.email;
  }
  get address() {
    return this.data.address;
  }
  get notes() {
    return this.data.notes;
  }
}
