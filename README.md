# Pump Creator Fee Collector

Automatically collects creator fees from Pump.fun every 30 seconds.

## Setup

1. Install dependencies:
```bash
npm install
```

2. Create a `.env` file in the root directory:
```bash
cp .env.example .env
```

3. Add your private key to `.env`:
```
PRIVATE_KEY=your_base58_encoded_private_key_here
```

## Usage

### Option 1: Run directly with Node.js

Run the collector:
```bash
npm start
```

### Option 2: Run with Docker

#### Using Docker Compose (Recommended)

1. Make sure your `.env` file is set up with your `PRIVATE_KEY`

2. Build and run:
```bash
docker-compose up -d
```

3. View logs:
```bash
docker-compose logs -f
```

4. Stop the container:
```bash
docker-compose down
```

#### Using Docker directly

1. Build the image:
```bash
docker build -t pump-fee-collector .
```

2. Run the container:
```bash
docker run -d \
  --name pump-fee-collector \
  --restart unless-stopped \
  --env-file .env \
  pump-fee-collector
```

3. View logs:
```bash
docker logs -f pump-fee-collector
```

4. Stop the container:
```bash
docker stop pump-fee-collector
```

The application will:
- Check for available creator fees every 30 seconds
- Automatically collect fees when available
- Send transactions with priority fees (0.00001 SOL)
- Display transaction confirmations and Solscan links

## Configuration

You can customize the following in `collectFees.js`:
- `COLLECTION_INTERVAL`: Time between fee checks (default: 30000ms = 30 seconds)
- `PRIORITY_FEE`: Priority fee amount in SOL (default: 0.00001)
- `RPC_URL`: Solana RPC endpoint (can also be set in `.env`)

## Security

⚠️ **Never commit your `.env` file or share your private key!**

The `.env` file is already in `.gitignore` to prevent accidental commits.

