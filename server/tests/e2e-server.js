import mongoose from 'mongoose';

// The real server on an empty database. Only a database made for tests is ever emptied.
await mongoose.connect(process.env.MONGODB_URL);
if (!mongoose.connection.name.startsWith('human3d_test_')) throw new Error(`Refusing to empty ${mongoose.connection.name}.`);
await mongoose.connection.dropDatabase();
await mongoose.disconnect();
await import('../src/index.js');
