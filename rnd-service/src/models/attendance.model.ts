import mongoose, { Schema, Document } from 'mongoose';

export interface IAttendanceRecord {
  student: mongoose.Types.ObjectId;
  status: 'present' | 'absent';
  morningStatus?: 'present' | 'absent';
  afternoonStatus?: 'present' | 'absent';
}

export interface IAttendance extends Document {
  date: Date;
  // Absent for registers an admin marked for a class that has no class teacher.
  classTeacher?: mongoose.Types.ObjectId;
  unassigned?: boolean;
  class: string;
  records: IAttendanceRecord[];
  lastEditedBy?: mongoose.Types.ObjectId;
  lastEditedAt?: Date;
}

const AttendanceSchema: Schema = new Schema({
  date: { type: Date, required: true },
  classTeacher: { type: Schema.Types.ObjectId, ref: 'Teacher', required: false },
  // true => admin-marked register for a class with no class teacher (keyed by date + class)
  unassigned: { type: Boolean, default: false },
  class: { type: String, required: true },
  records: [
    {
      student: { type: Schema.Types.ObjectId, ref: 'Student', required: true },
      status: { type: String, enum: ['present', 'absent'], required: true },
      morningStatus: { type: String, enum: ['present', 'absent'] },
      afternoonStatus: { type: String, enum: ['present', 'absent'] },
    },
  ],
  lastEditedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  lastEditedAt: { type: Date },
});

// Avoid duplicate registers for same class teacher on the same date. Partial, so
// admin-marked registers with no class teacher don't all collide on a null key.
AttendanceSchema.index(
  { date: 1, classTeacher: 1 },
  { unique: true, partialFilterExpression: { classTeacher: { $exists: true } } }
);
// ...and one admin-marked register per class per date when no teacher is assigned.
AttendanceSchema.index(
  { date: 1, class: 1 },
  { unique: true, partialFilterExpression: { unassigned: true } }
);

// Parent screens look a student up inside every register; without this each
// request scanned the whole attendance collection.
AttendanceSchema.index({ 'records.student': 1, date: -1 });

// Teacher reports (defaulters, student stats) filter by classTeacher alone,
// which the { date, classTeacher } index above cannot serve.
AttendanceSchema.index({ classTeacher: 1, date: 1 });

export const Attendance = mongoose.model<IAttendance>('Attendance', AttendanceSchema);
