import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { User } from '../users/schemas/user.schema';
import { CreateCourseDto } from './dto/create-course.dto';
import { UpdateCourseDto } from './dto/update-course.dto';
import { Course } from './schemas/course.schema';

@Injectable()
export class CoursesService {
  constructor(
    @InjectModel(Course.name) private readonly courseModel: Model<Course>,
    @InjectModel(User.name) private readonly userModel: Model<User>,
  ) {}

  async create(createCourseDto: CreateCourseDto) {
    const course = await this.courseModel.create({
      ...createCourseDto,
      students: createCourseDto.students ?? [],
    });

    if (createCourseDto.students?.length) {
      await this.userModel.updateMany(
        { _id: { $in: createCourseDto.students } },
        { $addToSet: { courses: course._id } },
      );
    }

    return this.courseModel
      .findById(course._id)
      .populate('students', 'firstName lastName email')
      .lean();
  }

  findAll() {
    return this.courseModel
      .find()
      .populate('students', 'firstName lastName email')
      .lean();
  }

  async findOne(id: string) {
    const course = await this.courseModel
      .findById(id)
      .populate('students', 'firstName lastName email')
      .lean();

    if (!course) {
      throw new NotFoundException('Course not found');
    }

    return course;
  }

  async update(id: string, updateCourseDto: UpdateCourseDto) {
    const oldCourse = await this.courseModel.findById(id).lean();

    if (!oldCourse) {
      throw new NotFoundException('Course not found');
    }

    const course = await this.courseModel
      .findByIdAndUpdate(id, updateCourseDto, { new: true })
      .populate('students', 'firstName lastName email')
      .lean();

    if (updateCourseDto.students) {
      await this.userModel.updateMany(
        { _id: { $in: oldCourse.students } },
        { $pull: { courses: oldCourse._id } },
      );
      await this.userModel.updateMany(
        { _id: { $in: updateCourseDto.students } },
        { $addToSet: { courses: oldCourse._id } },
      );
    }

    return course;
  }

  async addStudent(courseId: string, userId: string) {
    const [course, user] = await Promise.all([
      this.courseModel.findById(courseId),
      this.userModel.findById(userId),
    ]);

    if (!course) {
      throw new NotFoundException('Course not found');
    }

    if (!user) {
      throw new NotFoundException('User not found');
    }

    await Promise.all([
      this.courseModel.updateOne(
        { _id: courseId },
        { $addToSet: { students: userId } },
      ),
      this.userModel.updateOne(
        { _id: userId },
        { $addToSet: { courses: courseId } },
      ),
    ]);

    return this.findOne(courseId);
  }

  async remove(id: string) {
    const course = await this.courseModel.findByIdAndDelete(id);

    if (!course) {
      throw new NotFoundException('Course not found');
    }

    await this.userModel.updateMany(
      { courses: course._id },
      { $pull: { courses: course._id } },
    );

    return { message: 'Course deleted' };
  }
}
