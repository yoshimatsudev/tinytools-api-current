import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from './models/entities/user.entity';
import { Product } from './models/entities/product.entity';
import { SignInDto } from './models/dto/signIn.dto';
import { ConfigService } from '@nestjs/config';
import { EntityNotFoundError } from 'typeorm';
import { hashPassword, isPasswordHash, verifyPassword } from '../security/password-hash';
import { decryptSecret, encryptSecret } from '../security/secret-box';

@Injectable()
export class WebRepository {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,

    @InjectRepository(Product)
    private readonly productsRepository: Repository<Product>,

    private readonly config: ConfigService,
  ) {}

  /** Key used to encrypt users.tinyPassword at rest (env TINY_PASSWORD_KEY). */
  private tinyPasswordKey(): string | undefined {
    return this.config.get<string>('TINY_PASSWORD_KEY') || undefined;
  }

  async getTinyKeysByUserId(id: number): Promise<object> {
    const keys = await this.userRepository.findOne({
      select: {
        tinyLogin: true,
        tinyPassword: true,
      },
      where: {
        id: id,
      },
    });
    if (keys?.tinyPassword) {
      keys.tinyPassword = decryptSecret(keys.tinyPassword, this.tinyPasswordKey());
    }
    return keys;
  }

  async getApiKeyByUserId(id: number): Promise<object> {
    return await this.userRepository.findOne({
      select: {
        apiKey: true,
      },
      where: {
        id: id,
      },
    });
  }

  async getBotIsActiveByName(name: string): Promise<object> {
    return await this.userRepository.findOne({
      select: {
        botIsActive: true,
      },
      where: {
        name: name,
      },
    });
  }

  async getBotIsActiveById(id: number): Promise<object> {
    return await this.userRepository.findOne({
      select: {
        botIsActive: true,
      },
      where: {
        id: id,
      },
    });
  }

  async getApiKeyAndIdByName(name: string): Promise<object> {
    return await this.userRepository.findOne({
      select: {
        id: true,
        apiKey: true,
      },
      where: {
        name: name,
      },
    });
  }

  async updateApiKeyByUserId(id: number, apiKey: string): Promise<object> {
    return await this.userRepository.save({ id: id, apiKey: apiKey });
  }

  async updateTinyAccountByUserId(
    id: number,
    username: string,
    password: string,
  ): Promise<object> {
    const saved = await this.userRepository.save({
      id: id,
      tinyLogin: username,
      tinyPassword: encryptSecret(password, this.tinyPasswordKey()),
    });
    // Never hand the stored (encrypted) value back to the caller.
    return { id: saved.id, tinyLogin: saved.tinyLogin };
  }

  /**
   * Finds the user by username and checks the password against the stored
   * hash. Legacy plain-text passwords still work and are replaced by a hash
   * on the first successful login. Throws (like findOneOrFail did) when the
   * login is wrong.
   */
  async getUserByUserAndPassword(info: SignInDto): Promise<User> {
    const candidates = await this.userRepository.find({
      select: {
        id: true,
        username: true,
        password: true,
        name: true,
        email: true,
        role: true,
        botIsActive: true,
      },
      where: {
        username: info.username,
      },
    });

    for (const candidate of candidates) {
      if (!(await verifyPassword(info.password, candidate.password))) continue;

      if (!isPasswordHash(candidate.password)) {
        await this.userRepository.update(
          { id: candidate.id },
          { password: await hashPassword(info.password) },
        );
      }
      const { password, ...user } = candidate;
      return user as User;
    }

    throw new EntityNotFoundError(User, { username: info.username });
  }

  async getUserById(id: number): Promise<User> {
    return await this.userRepository.findOne({
      select: {
        id: true,
        username: true,
        name: true,
        email: true,
        role: true,
        botIsActive: true,
      },
      where: {
        id: id,
      },
    });
  }

  async getProductsByUserId(id: number): Promise<Product[]> {
    return await this.productsRepository.find({
      select: {
        id: true,
        isActive: true,
        sku: true,
        price: true,
        mercadoPrice: true,
        mercadoActive: true,
        sheinPrice: true,
        sheinActive: true,
        aliPrice: true,
        aliActive: true,
        shopeePrice: true,
        shopeeActive: true,
        tiktokPrice: true,
        tiktokActive: true,
      },
      where: {
        user: id,
      },
      order: {
        id: {
          direction: 'asc',
        },
      },
    });

    // return await this.productsRepository.find({
    //   select: {
    //     id: true,
    //     isActive: true,
    //     sku: true,
    //     price: true,
    //   },
    //   where: {
    //     user: id,
    //     store: store,
    //   },
    //   order: {
    //     id: {
    //       direction: 'asc',
    //     },
    //   },
    // });
  }

  async getProductsByUserIdMercado(id: number): Promise<Product[]> {
    return await this.productsRepository.find({
      select: {
        id: true,
        isActive: true,
        sku: true,
        price: true,
        mercadoPrice: true,
        mercadoActive: true,
        sheinPrice: true,
        sheinActive: true,
        aliPrice: true,
        aliActive: true,
        shopeePrice: true,
        shopeeActive: true,
      },
      where: {
        user: id,
        mercadoActive: true,
      },
      order: {
        id: {
          direction: 'asc',
        },
      },
    });
  }

  async getProductsByUserIdShein(id: number): Promise<Product[]> {
    return await this.productsRepository.find({
      select: {
        id: true,
        isActive: true,
        sku: true,
        price: true,
        mercadoPrice: true,
        mercadoActive: true,
        sheinPrice: true,
        sheinActive: true,
        aliPrice: true,
        aliActive: true,
        shopeePrice: true,
        shopeeActive: true,
      },
      where: {
        user: id,
        sheinActive: true,
      },
      order: {
        id: {
          direction: 'asc',
        },
      },
    });
  }

  async getProductsByUserIdAliexpress(id: number): Promise<Product[]> {
    return await this.productsRepository.find({
      select: {
        id: true,
        isActive: true,
        sku: true,
        price: true,
        mercadoPrice: true,
        mercadoActive: true,
        sheinPrice: true,
        sheinActive: true,
        aliPrice: true,
        aliActive: true,
        shopeePrice: true,
        shopeeActive: true,
      },
      where: {
        user: id,
        aliActive: true,
      },
      order: {
        id: {
          direction: 'asc',
        },
      },
    });
  }

  async getProductById(id: number, user: number) {
    return await this.productsRepository.findOne({
      where: {
        user: user,
        id: id,
      },
    });
  }

  async saveUser(user: User) {
    return await this.userRepository.save(user);
  }

  async saveProduct(product: Product) {
    return await this.productsRepository.save(product);
  }

  async removeProduct(product: Product) {
    return await this.productsRepository.remove(product);
  }
}
