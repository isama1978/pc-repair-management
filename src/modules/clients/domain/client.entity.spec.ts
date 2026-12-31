import { Client, ClientData } from './client.entity';

const data = (extra: Partial<ClientData> = {}): ClientData => ({
  fullname: 'Ana Pérez',
  phone: '123',
  dni: '30111222',
  ...extra,
});

describe('Client', () => {
  it('alcanza con nombre, teléfono y DNI', () => {
    expect(Client.create(data())).toMatchObject(data());
  });

  it.each([
    ['fullname', 'CLIENT_NAME_REQUIRED'],
    ['phone', 'CLIENT_PHONE_REQUIRED'],
    ['dni', 'CLIENT_DNI_REQUIRED'],
  ])('%s es obligatorio al crear y no se puede vaciar', (field, error) => {
    expect(() => Client.create(data({ [field]: ' ' }))).toThrow(error);
    expect(() => Client.create(data({ [field]: undefined }))).toThrow(error);
    expect(() => Client.create(data()).update({ [field]: '' })).toThrow(error);
  });

  it.each(['ana', 'ana@', '@x.com', 'ana@x', 'a b@x.com'])(
    'rechaza el email %p',
    (email) => {
      expect(() => Client.create(data({ email }))).toThrow('INVALID_EMAIL');
      expect(() => Client.create(data()).update({ email })).toThrow(
        'INVALID_EMAIL',
      );
    },
  );

  it('al editar conserva lo que no se indica y permite borrar lo opcional', () => {
    const client = Client.create(data({ email: 'ana@x.com', notes: 'VIP' }));
    client.update({ phone: '456', notes: null, address: undefined });

    expect(client).toMatchObject({
      fullname: 'Ana Pérez',
      phone: '456',
      email: 'ana@x.com',
      notes: null,
    });
  });

  it('un cliente anterior con datos inválidos se puede leer y corregir', () => {
    const client = new Client('c1', data({ email: 'viejo' }));
    client.update({ phone: '456' });
    client.update({ email: 'nuevo@x.com' });
    expect(client.email).toBe('nuevo@x.com');
  });
});
