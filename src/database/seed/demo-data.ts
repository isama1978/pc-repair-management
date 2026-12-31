import { ClientData } from '../../modules/clients/domain/client.entity';
import { WorkOrderStatus as S } from '../../modules/orders/domain/work-order-status';
import { UserRole } from '../../shared/domain/user-role';

// Todo es ficticio. El dominio .example está reservado para ejemplos.

export const ADMIN = {
  email: 'admin@taller.example',
  fullName: 'Ada Administradora',
  role: UserRole.ADMIN,
};
const LUCIA = {
  email: 'lucia@taller.example',
  fullName: 'Lucía Técnica',
  role: UserRole.TECH,
};
const DIEGO = {
  email: 'diego@taller.example',
  fullName: 'Diego Técnico',
  role: UserRole.TECH,
};
export const USERS = [ADMIN, LUCIA, DIEGO];

export const CLIENTS: ClientData[] = [
  {
    dni: 'DEMO-1',
    fullname: 'Clara Gómez',
    phone: '11 5555-0101',
    email: 'clara@cliente.example',
    address: 'Av. Siempreviva 742',
  },
  {
    dni: 'DEMO-2',
    fullname: 'Martín Pérez',
    phone: '11 5555-0102',
    notes: 'Prefiere que lo llamen por la tarde.',
  },
  {
    dni: 'DEMO-3',
    fullname: 'Estudio Contable Ruiz',
    phone: '11 5555-0103',
    email: 'estudio@cliente.example',
  },
  { dni: 'DEMO-4', fullname: 'Sofía Díaz', phone: '11 5555-0104' },
];

export interface DemoOrder {
  /** Identifica a la orden: si ya existe, no se vuelve a crear. */
  serialNumber: string;
  clientDni: string;
  technician: string;
  equipmentType: string;
  brand: string;
  model: string;
  aestheticCondition?: string;
  reportedFailure: string;
  /** Estado al que llega, recorriendo los anteriores. */
  status: S;
  diagnosis?: string;
  laborCost?: number;
  parts?: { sku: string; quantity: number }[];
}

export const ORDERS: DemoOrder[] = [
  {
    serialNumber: 'DEMO-ORDEN-1',
    clientDni: 'DEMO-1',
    technician: LUCIA.email,
    equipmentType: 'Laptop',
    brand: 'Dell',
    model: 'Latitude 5420',
    aestheticCondition: 'Tapa rayada',
    reportedFailure: 'La batería dura menos de una hora',
    status: S.DELIVERED,
    diagnosis: 'Batería agotada',
    laborCost: 60,
    parts: [{ sku: 'PART-BAT-1013', quantity: 1 }],
  },
  {
    serialNumber: 'DEMO-ORDEN-2',
    clientDni: 'DEMO-2',
    technician: LUCIA.email,
    equipmentType: 'PC',
    brand: 'Genérica',
    model: 'Torre ATX',
    reportedFailure: 'Muy lenta al abrir programas',
    status: S.READY,
    diagnosis: 'Memoria insuficiente',
    laborCost: 45,
    parts: [{ sku: 'PART-RAM-1003', quantity: 2 }],
  },
  {
    serialNumber: 'DEMO-ORDEN-3',
    clientDni: 'DEMO-3',
    technician: DIEGO.email,
    equipmentType: 'Laptop',
    brand: 'Lenovo',
    model: 'ThinkPad T14',
    reportedFailure: 'Se apaga sola',
    status: S.TESTING,
    diagnosis: 'Batería defectuosa y ventilador sucio',
    laborCost: 80,
    parts: [{ sku: 'PART-BAT-1044', quantity: 1 }],
  },
  {
    serialNumber: 'DEMO-ORDEN-4',
    clientDni: 'DEMO-3',
    technician: DIEGO.email,
    equipmentType: 'PC',
    brand: 'HP',
    model: 'ProDesk 400',
    reportedFailure: 'Hace ruido y a veces no encuentra el disco',
    status: S.REPAIRING,
    diagnosis: 'Disco con sectores dañados',
    laborCost: 70,
    parts: [{ sku: 'SSD-SA-240', quantity: 1 }],
  },
  {
    serialNumber: 'DEMO-ORDEN-5',
    clientDni: 'DEMO-4',
    technician: LUCIA.email,
    equipmentType: 'Laptop',
    brand: 'Samsung',
    model: 'Book 2',
    aestheticCondition: 'Pantalla rota',
    reportedFailure: 'Se cayó y no muestra imagen',
    status: S.WAITING_PARTS,
    diagnosis: 'Hay que cambiar la pantalla; no hay stock del modelo',
    laborCost: 90,
  },
  {
    serialNumber: 'DEMO-ORDEN-6',
    clientDni: 'DEMO-1',
    technician: DIEGO.email,
    equipmentType: 'All in one',
    brand: 'HP',
    model: '24-df1',
    reportedFailure: 'No arranca el sistema',
    status: S.BUDGETED,
    diagnosis: 'Disco dañado; conviene reemplazarlo por un SSD',
    laborCost: 65,
    parts: [{ sku: 'PART-ALM-1049', quantity: 1 }],
  },
  {
    serialNumber: 'DEMO-ORDEN-7',
    clientDni: 'DEMO-2',
    technician: LUCIA.email,
    equipmentType: 'Laptop',
    brand: 'Asus',
    model: 'VivoBook 15',
    reportedFailure: 'No carga',
    status: S.DIAGNOSING,
  },
  {
    serialNumber: 'DEMO-ORDEN-8',
    clientDni: 'DEMO-4',
    technician: DIEGO.email,
    equipmentType: 'PC',
    brand: 'Genérica',
    model: 'Mini ITX',
    reportedFailure: 'No enciende',
    status: S.RECEIVED,
  },
  {
    serialNumber: 'DEMO-ORDEN-9',
    clientDni: 'DEMO-1',
    technician: LUCIA.email,
    equipmentType: 'Laptop',
    brand: 'Acer',
    model: 'Aspire 3',
    reportedFailure: 'Se derramó líquido en el teclado',
    status: S.CANCELLED,
    diagnosis: 'Placa madre dañada',
    laborCost: 25,
    parts: [{ sku: 'PART-ACC-1011', quantity: 1 }],
  },
];
