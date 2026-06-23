const { TimeUuid } = require('cassandra-driver').types;

const generateTimeUUID = () => TimeUuid.now();

module.exports = { generateTimeUUID };