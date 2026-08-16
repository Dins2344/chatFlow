import { MongoMemoryServer } from 'mongodb-memory-server';

/**
 * Boots ONE in-memory MongoDB for the whole test run.
 *
 * Starting a mongod per test file is slow enough to blow past the hook
 * timeout once more than one file exists — the binary launch dominates, not
 * the tests. This starts it once and hands the URI to every file via env.
 */
let mongo: MongoMemoryServer;

export async function setup(): Promise<void> {
  mongo = await MongoMemoryServer.create();
  process.env.MONGO_TEST_URI = mongo.getUri();
}

export async function teardown(): Promise<void> {
  await mongo?.stop();
}
