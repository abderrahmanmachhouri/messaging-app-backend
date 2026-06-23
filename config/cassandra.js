const cassandra = require('cassandra-driver');
const { Client } = cassandra;

const client = new Client({
  contactPoints: [process.env.CASSANDRA_CONTACT_POINTS],
  localDataCenter: 'datacenter1',
  keyspace: process.env.CASSANDRA_KEYSPACE,
});

client.connect()
  .then(() => console.log('Connected to Cassandra'))
  .catch(err => console.error('Cassandra connection error:', err));

module.exports = client;