import { Client } from '../domain/client.entity';
import { ClientRepository } from '../domain/client.repository';
import { CreateClientUseCase } from './create-client.use-case';
import { QueryClientsUseCase } from './query-clients.use-case';
import { UpdateClientUseCase } from './update-client.use-case';

const data = { fullname: 'Clara', phone: '123', dni: '1', notes: 'nota' };

function setup() {
  const client = new Client('c1', data);
  const repository = {
    save: jest.fn(async (created: Client) => created),
    update: jest.fn(async () => undefined),
    findById: async (id: string) => (id === 'c1' ? client : null),
    search: jest.fn(async () => ({ items: [client], total: 1 })),
  } satisfies ClientRepository;
  return {
    client,
    repository,
    create: new CreateClientUseCase(repository),
    update: new UpdateClientUseCase(repository),
    query: new QueryClientsUseCase(repository),
  };
}

describe('Clientes', () => {
  it('registra un cliente válido', async () => {
    const { create, repository } = setup();
    expect(await create.execute(data)).toMatchObject(data);
    expect(repository.save).toHaveBeenCalledTimes(1);
  });

  it('no guarda uno inválido', async () => {
    const { create, repository } = setup();
    await expect(create.execute({ ...data, phone: ' ' })).rejects.toThrow(
      'CLIENT_PHONE_REQUIRED',
    );
    expect(repository.save).not.toHaveBeenCalled();
  });

  it('edita solo lo indicado y null borra', async () => {
    const { update, repository, client } = setup();
    await update.execute('c1', { phone: '456', notes: null });

    expect(client).toMatchObject({ fullname: 'Clara', phone: '456' });
    expect(client.notes).toBeNull();
    expect(repository.update).toHaveBeenCalledWith(client);
  });

  it('una edición inválida no se guarda', async () => {
    const { update, repository, client } = setup();
    await expect(update.execute('c1', { email: 'x' })).rejects.toThrow(
      'INVALID_EMAIL',
    );
    expect(client.email).toBeUndefined();
    expect(repository.update).not.toHaveBeenCalled();
  });

  it('busca con filtros y página', async () => {
    const { query, repository, client } = setup();
    const page = { page: 2, limit: 5 };
    expect((await query.search({ name: 'cla' }, page)).items).toEqual([client]);
    expect(repository.search).toHaveBeenCalledWith({ name: 'cla' }, page);
  });

  it('informa si el cliente no existe', async () => {
    const { query, update, client } = setup();
    expect(await query.findById('c1')).toBe(client);
    await expect(query.findById('x')).rejects.toThrow('CLIENT_NOT_FOUND');
    await expect(update.execute('x', {})).rejects.toThrow('CLIENT_NOT_FOUND');
  });
});
