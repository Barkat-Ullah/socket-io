# 🚀 Modular Monolith - Postman Testing Guide

Complete API testing collection with step-by-step instructions to test all features.

## 📥 Setup

### 1. Import Collection & Environment

1. **Download** these files:
   - `Modular-Monolith.postman_collection.json` - API Collection
   - `Modular-Monolith-env.postman_environment.json` - Environment Variables

2. **Import in Postman**:
   - Click `Import` button (top-left)
   - Select both files
   - Click `Import`

3. **Select Environment**:
   - Top-right dropdown → Select `Modular Monolith - Development`

### 2. Start the Server

```bash
npm run dev
```

Server runs on `http://localhost:4000`

---

## 🧪 Testing Flow

### Step 1: Health Check

**Request**: `GET /health`

- Verifies server is running
- No authentication needed

### Step 2: User Registration

**Request**: `POST /api/auth/register`

**Body**:

```json
{
  "email": "alice@example.com",
  "username": "alice",
  "password": "Password1",
  "displayName": "Alice Smith"
}
```

**What happens**:

- ✅ User created
- ✅ `access_token` saved to environment (auto-extract via test script)
- ✅ `refresh_token` saved to environment
- ✅ `user_id` saved to environment

---

### Step 3: Register Second User (for testing conversations)

**Request**: `POST /api/auth/register`

**Body**:

```json
{
  "email": "bob@example.com",
  "username": "bob",
  "password": "Password1",
  "displayName": "Bob Johnson"
}
```

**After response**:

- ✅ Copy the `user_id` from response
- ✅ Paste it into `other_user_id` variable in environment (top-right)

---

### Step 4: Login (Alternative to Register)

**Request**: `POST /api/auth/login`

**Body**:

```json
{
  "email": "alice@example.com",
  "password": "Password1"
}
```

**What happens**:

- ✅ Login successful
- ✅ `access_token` and `refresh_token` auto-extracted

---

### Step 5: Get My Profile

**Request**: `GET /api/auth/me`

**Headers**:

- `Authorization: Bearer {{access_token}}`

**Expected**: Returns your user profile

---

### Step 6: Search Users

**Request**: `GET /api/users?q=bob`

**Headers**:

- `Authorization: Bearer {{access_token}}`

**Expected**: Returns users matching search query

---

### Step 7: Get Online Users

**Request**: `GET /api/users/online`

**Headers**:

- `Authorization: Bearer {{access_token}}`

**Expected**: Returns list of online users

---

### Step 8: Update Your Profile

**Request**: `PATCH /api/users/me`

**Headers**:

- `Authorization: Bearer {{access_token}}`

**Body**:

```json
{
  "displayName": "Alice Updated",
  "avatarUrl": "https://example.com/avatar.jpg"
}
```

---

### Step 9: Create Direct Conversation

**Request**: `POST /api/chat/conversations`

**Headers**:

- `Authorization: Bearer {{access_token}}`

**Body**:

```json
{
  "type": "DIRECT",
  "memberIds": ["{{other_user_id}}"]
}
```

**What happens**:

- ✅ Conversation created with the other user
- ✅ `conversation_id` auto-extracted and saved

---

### Step 10: Create Group Conversation

**Request**: `POST /api/chat/conversations`

**Headers**:

- `Authorization: Bearer {{access_token}}`

**Body**:

```json
{
  "type": "GROUP",
  "name": "Development Team",
  "memberIds": ["{{other_user_id}}"]
}
```

**What happens**:

- ✅ Group conversation created
- ✅ `group_conversation_id` auto-extracted and saved

---

### Step 11: Get All Conversations

**Request**: `GET /api/chat/conversations`

**Headers**:

- `Authorization: Bearer {{access_token}}`

**Expected**: Returns list of all your conversations with last message

---

### Step 12: Get Conversation by ID

**Request**: `GET /api/chat/conversations/{{conversation_id}}`

**Headers**:

- `Authorization: Bearer {{access_token}}`

**Expected**: Returns specific conversation with members and last message

---

### Step 13: Send Message

**Request**: `POST /api/chat/messages`

**Headers**:

- `Authorization: Bearer {{access_token}}`

**Body**:

```json
{
  "conversationId": "{{conversation_id}}",
  "content": "Hello! How are you doing?",
  "type": "TEXT"
}
```

**What happens**:

- ✅ Message created
- ✅ `message_id` auto-extracted and saved

**Send multiple messages** (repeat with different content):

```json
{
  "conversationId": "{{conversation_id}}",
  "content": "This is another message",
  "type": "TEXT"
}
```

---

### Step 14: Get Messages from Conversation

**Request**: `GET /api/chat/conversations/{{conversation_id}}/messages?limit=50`

**Headers**:

- `Authorization: Bearer {{access_token}}`

**Query Parameters**:

- `limit`: 50 (default message count)
- `cursor`: (optional, for pagination)

**Expected**: Returns paginated messages with sender info

---

### Step 15: Edit Message

**Request**: `PATCH /api/chat/messages/{{message_id}}`

**Headers**:

- `Authorization: Bearer {{access_token}}`

**Body**:

```json
{
  "content": "Hello! Updated message."
}
```

**Expected**: Message updated with `isEdited: true`

---

### Step 16: Delete Message

**Request**: `DELETE /api/chat/messages/{{message_id}}`

**Headers**:

- `Authorization: Bearer {{access_token}}`

**Expected**: Message marked as deleted

---

### Step 17: Initiate Audio Call

**Request**: `POST /api/signaling`

**Headers**:

- `Authorization: Bearer {{access_token}}`

**Body**:

```json
{
  "receiverId": "{{other_user_id}}",
  "type": "AUDIO"
}
```

**What happens**:

- ✅ Call session created with status `PENDING`
- ✅ `call_id` auto-extracted and saved

---

### Step 18: Initiate Video Call

**Request**: `POST /api/signaling`

**Headers**:

- `Authorization: Bearer {{access_token}}`

**Body**:

```json
{
  "receiverId": "{{other_user_id}}",
  "type": "VIDEO"
}
```

---

### Step 19: Get Call History

**Request**: `GET /api/signaling/history`

**Headers**:

- `Authorization: Bearer {{access_token}}`

**Expected**: Returns all your call history with timestamps and duration

---

### Step 20: Get Call by ID

**Request**: `GET /api/signaling/{{call_id}}`

**Headers**:

- `Authorization: Bearer {{access_token}}`

**Expected**: Returns specific call details

---

### Step 21: Accept Call

**Request**: `PATCH /api/signaling/{{call_id}}/accept`

**Headers**:

- `Authorization: Bearer {{access_token}}`

**Expected**: Call status changes to `ACTIVE`

---

### Step 22: End Call

**Request**: `PATCH /api/signaling/{{call_id}}/end`

**Headers**:

- `Authorization: Bearer {{access_token}}`

**Expected**: Call status changes to `ENDED`, duration calculated

---

### Step 23: Decline Call

**Request**: `PATCH /api/signaling/{{call_id}}/decline`

**Headers**:

- `Authorization: Bearer {{access_token}}`

**Expected**: Call status changes to `DECLINED`

---

### Step 24: Refresh Token

**Request**: `POST /api/auth/refresh`

**Body**:

```json
{
  "refreshToken": "{{refresh_token}}"
}
```

**What happens**:

- ✅ New `access_token` generated
- ✅ New `refresh_token` generated
- ✅ Both auto-saved to environment

---

### Step 25: Logout

**Request**: `POST /api/auth/logout`

**Headers**:

- `Authorization: Bearer {{access_token}}`

**Body**:

```json
{
  "refreshToken": "{{refresh_token}}"
}
```

**Expected**: Tokens revoked, user logged out

---

## 📊 Test Scenarios

### Scenario 1: Complete Chat Flow

1. Register Alice
2. Register Bob
3. Create DIRECT conversation
4. Send messages (Alice → Bob)
5. Edit message
6. View conversation messages
7. Delete message

### Scenario 2: Group Chat

1. Create GROUP conversation with multiple users
2. Send messages in group
3. View group messages
4. Edit/delete messages

### Scenario 3: Audio Call Flow

1. Alice initiates AUDIO call to Bob
2. Bob accepts call
3. Verify call is ACTIVE
4. End call
5. Check call history

### Scenario 4: Video Call Flow

1. Alice initiates VIDEO call to Bob
2. Bob declines call
3. Verify call is DECLINED

### Scenario 5: Token Refresh

1. Login user
2. Call refresh token endpoint
3. Verify new tokens are returned
4. Use new token for subsequent requests

### Scenario 6: User Management

1. Register user
2. Update profile (displayName, avatar)
3. Search for users
4. Get online users
5. View user profile

---

## 🔐 Authentication

All protected endpoints require:

```
Authorization: Bearer {{access_token}}
```

The collection automatically:

- ✅ Extracts tokens from register/login responses
- ✅ Saves them to environment variables
- ✅ Injects them into subsequent requests

---

## 💾 Environment Variables Reference

| Variable                | Description             | Set By                                  |
| ----------------------- | ----------------------- | --------------------------------------- |
| `base_url`              | API base URL            | Manual (default: http://localhost:4000) |
| `access_token`          | JWT access token        | Register/Login/Refresh                  |
| `refresh_token`         | JWT refresh token       | Register/Login/Refresh                  |
| `user_id`               | Current user ID         | Register                                |
| `other_user_id`         | Other user ID           | Manual (from register response)         |
| `conversation_id`       | Current conversation ID | Create Conversation                     |
| `group_conversation_id` | Group conversation ID   | Create Group Conversation               |
| `message_id`            | Current message ID      | Send Message                            |
| `call_id`               | Current call ID         | Initiate Call                           |

---

## ❌ Common Issues & Solutions

### Issue: "401 Unauthorized"

**Solution**:

- ✅ Ensure `access_token` is set in environment
- ✅ Token might be expired, use Refresh Token endpoint
- ✅ Check Authorization header format: `Bearer <token>`

### Issue: "400 Bad Request"

**Solution**:

- ✅ Check request body JSON format
- ✅ Verify all required fields are present
- ✅ Check variable placeholders are replaced (e.g., `{{conversation_id}}`)

### Issue: "404 Not Found"

**Solution**:

- ✅ Verify resource IDs exist
- ✅ Check `other_user_id` is set correctly
- ✅ Ensure conversation/message IDs are valid

### Issue: "500 Server Error"

**Solution**:

- ✅ Check server is running: `npm run dev`
- ✅ Check database connection
- ✅ Review server logs for details

---

## 🧬 WebSocket Testing (Bonus)

For real-time chat and signaling events, you can use `socket.io-client`:

```bash
npm install -S socket.io-client
```

**Connect example**:

```javascript
const io = require("socket.io-client");

const socket = io("http://localhost:4000", {
  auth: {
    token: "your-jwt-access-token",
  },
});

// Listen for messages
socket.on("message:received", (data) => {
  console.log("New message:", data);
});

// Listen for calls
socket.on("call:incoming", (data) => {
  console.log("Incoming call:", data);
});
```

---

## 📝 Notes

- **Database**: Uses PostgreSQL (ensure it's running)
- **Defaults**: Check `.env.example` for environment variables
- **Testing**: All endpoints are tested sequentially as shown above
- **Real-time**: WebSocket events are emitted alongside REST responses
- **Pagination**: Chat messages support cursor-based pagination

---

Happy Testing! 🎉
