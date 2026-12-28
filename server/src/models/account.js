import mongoose from 'mongoose';

const { Schema, model } = mongoose;
const id = Schema.Types.ObjectId;

export const ROLES = ['SUPER_ADMIN', 'EDUCATOR', 'STUDENT', 'USER'];

export const User = model('User', new Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true, select: false },
  role: { type: String, enum: ROLES, default: 'USER', index: true },
  disabled: { type: Boolean, default: false },
}, { timestamps: true }));

/** `_id` is the hash of the cookie. MongoDB removes a session once it has expired. */
export const Session = model('Session', new Schema({
  _id: String,
  user: { type: id, ref: 'User', required: true, index: true },
  expiresAt: { type: Date, required: true, expires: 0 },
}));

export const PasswordReset = model('PasswordReset', new Schema({
  _id: String,
  user: { type: id, ref: 'User', required: true, index: true },
  expiresAt: { type: Date, required: true, expires: 0 },
}));

/** Account events, for the administration page. Kept for one year. */
export const ActivityLog = model('ActivityLog', new Schema({
  user: { type: id, ref: 'User', required: true, index: true },
  actor: { type: id, ref: 'User', required: true },
  action: { type: String, required: true },
  detail: String,
  at: { type: Date, default: Date.now, expires: '365d' },
}, { versionKey: false }));

export const logEvent = (user, action, { actor = user, detail } = {}) => ActivityLog.create({ user: user._id, actor: actor._id, action, detail });

/** One document for each reader. The paths hold ids that were checked against the anatomy content. */
export const UserProgress = model('UserProgress', new Schema({
  _id: { type: id, ref: 'User' },
  explored: { type: Object, default: {} }, // structure id -> time it was last opened
  tours: { type: Object, default: {} }, // tour id -> { step, done }
  cards: { type: Object, default: {} }, // content key -> known
  days: { type: [String], default: [] },
}, { timestamps: true, minimize: false, versionKey: false }));

const bookmark = new Schema({
  user: { type: id, ref: 'User', required: true },
  structure: { type: String, ref: 'AnatomicalStructure', required: true },
  at: { type: Number, required: true },
}, { versionKey: false });
bookmark.index({ user: 1, structure: 1 }, { unique: true });
export const Bookmark = model('Bookmark', bookmark);

const attempt = new Schema({
  user: { type: id, ref: 'User', required: true },
  quiz: { type: String, ref: 'Quiz', required: true },
  score: { type: Number, required: true },
  total: { type: Number, required: true },
  at: { type: Number, required: true },
  // Empty when the score was counted by the browser, before answers were saved.
  answers: [{ _id: false, question: String, option: String, right: Boolean }],
}, { versionKey: false });
// The same attempt sent twice, for example after a lost connection, is saved once.
attempt.index({ user: 1, at: -1, quiz: 1 }, { unique: true });
export const QuizAttempt = model('QuizAttempt', attempt);
