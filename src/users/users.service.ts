import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Course } from '../courses/schemas/course.schema';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { User } from './schemas/user.schema';

type CreateUserInput = CreateUserDto & {
  avatar?: string;
  role?: string;
};

@Injectable()
export class UsersService {
  private readonly baseUrl = 'http://localhost:4000';

  constructor(
    @InjectModel(User.name) private readonly userModel: Model<User>,
    @InjectModel(Course.name) private readonly courseModel: Model<Course>,
  ) {}

  private withAvatarUrl(user: any) {
    return {
      ...user,
      avatarUrl: user.avatar ? `${this.baseUrl}/${user.avatar}` : null,
    };
  }

  async create(createUserDto: CreateUserInput) {
    try {
      const user = await this.userModel.create(createUserDto);

      if (createUserDto.courses?.length) {
        await this.courseModel.updateMany(
          { _id: { $in: createUserDto.courses } },
          { $addToSet: { students: user._id } },
        );
      }

      const savedUser = await this.userModel
        .findById(user._id)
        .populate('courses', 'name grade')
        .lean();

      return this.withAvatarUrl(savedUser);
    } catch (error) {
      if (error && typeof error === 'object' && 'code' in error) {
        const mongoError = error as { code?: number };
        if (mongoError.code === 11000) {
          throw new ConflictException('Email already exists');
        }
      }

      throw error;
    }
  }

  async findAll() {
    const users = await this.userModel
      .find()
      .populate('courses', 'name grade')
      .lean();

    return users.map((user) => this.withAvatarUrl(user));
  }

  async findOne(id: string) {
    const user = await this.userModel
      .findById(id)
      .populate('courses', 'name grade')
      .lean();

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return this.withAvatarUrl(user);
  }

  async findByEmail(email: string) {
    return this.userModel.findOne({ email }).exec();
  }

  async update(id: string, updateUserDto: UpdateUserDto) {
    const oldUser = await this.userModel.findById(id).lean();

    if (!oldUser) {
      throw new NotFoundException('User not found');
    }

    const user = await this.userModel
      .findByIdAndUpdate(id, updateUserDto, { new: true })
      .populate('courses', 'name grade')
      .lean();

    if (updateUserDto.courses) {
      await this.courseModel.updateMany(
        { _id: { $in: oldUser.courses } },
        { $pull: { students: oldUser._id } },
      );
      await this.courseModel.updateMany(
        { _id: { $in: updateUserDto.courses } },
        { $addToSet: { students: oldUser._id } },
      );
    }

    return this.withAvatarUrl(user);
  }

  async remove(id: string) {
    const user = await this.userModel.findByIdAndDelete(id);

    if (!user) {
      throw new NotFoundException('User not found');
    }

    await this.courseModel.updateMany(
      { students: user._id },
      { $pull: { students: user._id } },
    );

    return { message: 'User deleted' };
  }
}
