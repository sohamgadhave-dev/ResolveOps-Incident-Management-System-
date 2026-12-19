import 'dotenv/config';
import mongoose from 'mongoose';
import { parseEnvironment } from '../src/config/env.js';

const config = parseEnvironment(process.env);
try {
  await mongoose.connect(config.MONGODB_URI);
  const vector = {
    type: 'vector',
    path: 'embedding',
    numDimensions: config.EMBEDDING_DIMENSIONS,
    similarity: 'cosine',
  };
  const indexes = [
    {
      collection: 'knowledgeentries',
      name: 'knowledge_vector',
      fields: [
        vector,
        ...['approvalStatus', 'indexingStatus', 'embeddingModel'].map(
          (path) => ({ type: 'filter', path }),
        ),
      ],
    },
    {
      collection: 'incidents',
      name: 'incident_vector',
      fields: [
        vector,
        ...['reporterId', 'assignedEngineerId', 'embeddingModel'].map(
          (path) => ({ type: 'filter', path }),
        ),
      ],
    },
  ];
  for (const index of indexes) {
    await mongoose.connection.db!.command({
      createSearchIndexes: index.collection,
      indexes: [
        {
          name: index.name,
          type: 'vectorSearch',
          definition: { fields: index.fields },
        },
      ],
    });
    console.log(
      'Requested index ' +
        index.name +
        '. Wait for it to become queryable in Atlas.',
    );
  }
} finally {
  await mongoose.disconnect();
}
