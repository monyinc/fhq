# Agentic Commerce 2.0: Frida Protocol

v1.1.2 · December 3, 2026 · On the web: https://frida.chat/protocol/

> Frida Protocol turns agentic commerce into an inventory-aware bilateral negotiation between buyer agent and merchant agent

This is the Markdown edition of the guide, for agents and other plain-text readers: the same text as the web page, a file per chapter, each figure linked and described in words. Chapter V is a live demo that needs a browser, so only its text is here. The whole guide in one file: https://frida.chat/llms-full.txt

## Contents

- [I. Introduction](https://frida.chat/protocol/introduction.md)
  - 1.1 The missing step
  - 1.2 What changes
  - 1.3 How one negotiation works
- [II. The economics](https://frida.chat/protocol/economics.md)
  - 2.1 Why price tags exist
  - 2.2 What a fixed price leaves on the table
  - 2.3 Inventory melts
  - 2.4 From the ad tax to the buyer
  - 2.5 A private order book
  - 2.6 When prices clear at machine speed
- [III. The game](https://frida.chat/protocol/game.md)
  - 3.1 Two private numbers
  - 3.2 Why the budget never leaves
  - 3.3 Patience is inventory
  - 3.4 Competition does the rest
  - 3.5 A bigger pie
  - 3.6 Cheating, and what it buys
  - 3.7 A repeated game
- [IV. The wire: A2A](https://frida.chat/protocol/wire.md)
  - 4.1 An extension, not a new network
  - 4.2 Discovery and activation
  - 4.3 Eight messages
  - 4.4 The offer is the state
  - 4.5 What stays private, and how
  - 4.6 Trust tiers
  - 4.7 Settlement
  - 4.8 Words in front, code underneath
- [V. Demo](https://frida.chat/protocol/demo.md)
  - 5.1 As a buyer
  - 5.2 Haggle with the store yourself
  - 5.3 As a merchant

## The protocol at a glance

- **Extension URI**: `https://protocol.frida.chat/ext/frida-protocol/v1`
- **Media type**: `application/vnd.frida-protocol.v1+json`
- **Transport**: A2A 1.0, JSON-RPC binding (`SendMessage`)
- **Schema**: [JSON Schema](https://protocol.frida.chat/ext/frida-protocol/v1/schema.json) (draft 2020-12)
- **Specification**: [frida-protocol/1, version 1.1.2 (draft)](https://protocol.frida.chat/protocol)
- **Reference SDK**: `frida-protocol` 1.8.2, Apache-2.0, no dependencies, Web Crypto only

To implement it, read [IV. The wire: A2A](https://frida.chat/protocol/wire.md) and the specification.
