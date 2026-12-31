import { Injectable } from '@nestjs/common';
import { FindOptionsWhere, Raw } from 'typeorm';
import { Page, PageRequest } from '../../../../shared/domain/page';
import { contains } from '../../../../shared/infrastructure/persistence/contains';
import { isUniqueViolation } from '../../../../shared/infrastructure/persistence/postgres-errors';
import { TypeOrmUnitOfWork } from '../../../../shared/infrastructure/persistence/typeorm-unit-of-work';
import { EmailAlreadyExistsException } from '../../domain/exceptions/email-already-exists.exception';
import { User } from '../../domain/user.entity';
import { UserRole } from '../../../../shared/domain/user-role';
import { UserFilters, UserRepository } from '../../domain/user.repository';
import { UserOrmEntity } from './user.orm-entity';

const LOCK = { mode: 'pessimistic_write' } as const;

@Injectable()
export class TypeOrmUserRepository extends UserRepository {
  constructor(private readonly unitOfWork: TypeOrmUnitOfWork) {
    super();
  }

  private get repository() {
    return this.unitOfWork.manager.getRepository(UserOrmEntity);
  }

  async findById(id: string): Promise<User | null> {
    const orm = await this.repository.findOne({ where: { id } });
    return orm ? this.toDomain(orm) : null;
  }

  async findByIdForUpdate(id: string): Promise<User | null> {
    const orm = await this.repository.findOne({ where: { id }, lock: LOCK });
    return orm ? this.toDomain(orm) : null;
  }

  async findByEmail(email: string): Promise<User | null> {
    const orm = await this.repository.findOne({
      where: {
        email: Raw((column) => `LOWER(${column}) = LOWER(:email)`, { email }),
      },
    });
    return orm ? this.toDomain(orm) : null;
  }

  async findActiveAdminsForUpdate(): Promise<User[]> {
    const orms = await this.repository.find({
      where: { role: UserRole.ADMIN, isActive: true },
      // Siempre en el mismo orden, para evitar bloqueos cruzados.
      order: { id: 'ASC' },
      lock: LOCK,
    });
    return orms.map((orm) => this.toDomain(orm));
  }

  async search(
    { search, role, includeInactive }: UserFilters,
    { page, limit }: PageRequest,
  ): Promise<Page<User>> {
    const common: FindOptionsWhere<UserOrmEntity> = {
      role,
      ...(!includeInactive && { isActive: true }),
    };
    const [orms, total] = await this.repository.findAndCount({
      where: search
        ? [
            { ...common, fullName: contains(search) },
            { ...common, email: contains(search) },
          ]
        : common,
      order: { fullName: 'ASC', id: 'ASC' },
      skip: (page - 1) * limit,
      take: limit,
    });
    return { items: orms.map((orm) => this.toDomain(orm)), total };
  }

  async save(user: User): Promise<User> {
    const saved = await this.repository
      .save(this.repository.create(this.toColumns(user)))
      .catch(this.translateError(user.email));
    return this.toDomain(saved);
  }

  async update(user: User): Promise<void> {
    await this.repository
      .update(user.id!, this.toColumns(user))
      .catch(this.translateError(user.email));
  }

  private toColumns(user: User) {
    const { email, passwordHash, fullName, role, isActive } = user;
    return { email, passwordHash, fullName, role, isActive };
  }

  private toDomain(orm: UserOrmEntity): User {
    const { id, email, passwordHash, fullName, role, createdAt } = orm;
    // La columna admite nulos: sin un valor explícito no se da acceso.
    const isActive = orm.isActive === true;
    return new User({
      id,
      email,
      passwordHash,
      fullName,
      role,
      isActive,
      createdAt,
    });
  }

  private translateError(email: string) {
    return (error: unknown): never => {
      if (isUniqueViolation(error)) {
        throw new EmailAlreadyExistsException(email);
      }
      throw error;
    };
  }
}
