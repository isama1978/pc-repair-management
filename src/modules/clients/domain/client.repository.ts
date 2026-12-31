import { Page, PageRequest } from '../../../shared/domain/page';
import { Client } from './client.entity';

export interface ClientFilters {
  /** Parte del nombre, sin distinguir mayúsculas. */
  name?: string;
  dni?: string;
}

export abstract class ClientRepository {
  abstract save(client: Client): Promise<Client>;
  abstract update(client: Client): Promise<void>;
  abstract findById(id: string): Promise<Client | null>;
  abstract search(
    filters: ClientFilters,
    page: PageRequest,
  ): Promise<Page<Client>>;
}
