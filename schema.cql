CREATE KEYSPACE IF NOT EXISTS messaging WITH replication = {'class': 'SimpleStrategy', 'replication_factor': 1};

USE messaging;

CREATE TABLE users (
    user_id UUID PRIMARY KEY,
    username TEXT,
    created_at TIMESTAMP
);

CREATE TABLE conversations (
    conv_id UUID PRIMARY KEY,
    type TEXT,
    name TEXT,
    created_at TIMESTAMP,
    created_by UUID
);

CREATE TABLE conversation_participants (
    conv_id UUID,
    user_id UUID,
    joined_at TIMESTAMP,
    last_read_message_id UUID,
    PRIMARY KEY (conv_id, user_id)
);

CREATE TABLE user_conversations (
    user_id UUID,
    conv_id UUID,
    last_message_time TIMESTAMP,
    PRIMARY KEY (user_id, conv_id)
);

CREATE TABLE messages (
    conv_id UUID,
    message_id TIMEUUID,
    sender_id UUID,
    content TEXT,
    sent_at TIMESTAMP,
    status TEXT,
    PRIMARY KEY (conv_id, message_id)
) WITH CLUSTERING ORDER BY (message_id DESC);

CREATE TABLE message_status (
    conv_id UUID,
    message_id UUID,
    user_id UUID,
    status TEXT,
    updated_at TIMESTAMP,
    PRIMARY KEY ((conv_id, message_id), user_id)
);