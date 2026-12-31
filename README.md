# Branch Portal, demo

The screens a money transfer branch works with: send and pay out transfers, load a wallet, pay cash from it, read an identity card and print receipts.

**This is a demo.** The company, people, phone numbers, balances and fees are invented. There is no server: everything runs in the browser and nothing is sent or stored.

![Dashboard](docs/dashboard.png)

## What you can try

- Log in with a phone number, a password and a 6-digit code
- Send a transfer in three steps, with the fee calculated before you confirm
- Pay out a transfer with its code. A paid code cannot be used again
- Load a wallet, or pay cash from it
- Scan a sample identity card that fills the form
- Watch the paper slip fill in while you type, then print a branch copy and a customer copy
- See the cash in the drawer and the list of transactions change after every operation

![Send money](docs/send.png)

![Receipt](docs/receipt.png)

## Demo account

| | |
| --- | --- |
| Phone | `00 555 010` |
| Password | `demo` |
| Code | `123456` |
| Transfer code to pay out | `5000 1234 5678` |

## Built with

React, TypeScript and Vite.

## Run it

You need Node.js 22 or newer.

```
npm install
npm run dev
```
