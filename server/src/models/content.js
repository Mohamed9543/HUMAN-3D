import mongoose from 'mongoose';

const { Schema, model } = mongoose;
const options = { versionKey: false, timestamps: true };
const reference = { _id: false, title: String, url: String };

export const AnatomicalSystem = model('AnatomicalSystem', new Schema({
  _id: String,
  order: Number,
  name: { type: String, required: true },
  color: String,
  summary: String,
  overview: String,
  relations: String,
  principal: [{ type: String, ref: 'AnatomicalStructure' }],
  structures: Number, // how many have a 3D model
  references: [reference],
}, options));

const structure = new Schema({
  _id: String,
  name: { type: String, required: true },
  scientificName: String,
  commonName: String,
  names: [String], // normalised, for search
  fma: String, // id in the Foundational Model of Anatomy
  system: { type: String, ref: 'AnatomicalSystem', required: true },
  alsoIn: [{ type: String, ref: 'AnatomicalSystem' }],
  group: String,
  side: String,
  parent: { type: String, ref: 'AnatomicalStructure', index: true },
  contentKey: { type: String, index: true },
  description: String,
  functions: [String],
  location: String,
  structure: String,
  note: String,
  references: [reference],
  asset: { type: String, ref: 'AnatomicalAsset' },
  available: { type: Boolean, required: true },
  unavailableReason: String,
}, { ...options, discriminatorKey: 'kind' });
structure.index({ system: 1, name: 1 });
structure.index({ names: 1 });
export const AnatomicalStructure = model('AnatomicalStructure', structure);
AnatomicalStructure.discriminator('SingleStructure', new Schema({}), 'structure');
AnatomicalStructure.discriminator('EntryWithoutModel', new Schema({}), 'entry');
export const Organ = AnatomicalStructure.discriminator('Organ', new Schema({ parts: [{ type: String, ref: 'AnatomicalStructure' }] }), 'organ');

const relationship = new Schema({
  _id: String,
  from: { type: String, ref: 'AnatomicalStructure', required: true, index: true },
  to: { type: String, ref: 'AnatomicalStructure', required: true, index: true },
  type: { type: String, enum: ['related', 'part-of'], required: true },
}, options);
export const AnatomicalRelationship = model('AnatomicalRelationship', relationship);

export const AnatomicalAsset = model('AnatomicalAsset', new Schema({
  _id: String, file: String, bytes: Number, structures: Number, triangles: Number, license: String, sources: [String],
}, options));

export const LearningTour = model('LearningTour', new Schema({
  _id: String, order: Number, title: String, goal: String, intro: String, system: { type: String, ref: 'AnatomicalSystem' },
  stops: [{ _id: false, structure: { type: String, ref: 'AnatomicalStructure' }, name: String, lead: String }],
}, options));

export const Quiz = model('Quiz', new Schema({
  _id: String, order: Number, title: String, systems: [String],
  size: Number, // questions in one attempt
  mixed: Boolean, // draws from every quiz
}, options));

export const QuizQuestion = model('QuizQuestion', new Schema({
  _id: String,
  quiz: { type: String, ref: 'Quiz', index: true },
  kind: String,
  prompt: String,
  detail: String,
  structure: { type: String, ref: 'AnatomicalStructure' },
  options: [{ _id: false, id: String, label: String }],
  answer: String,
}, options));
