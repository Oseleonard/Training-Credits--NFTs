import { describe, expect, it } from "vitest";

const accounts = simnet.getAccounts();
const deployer = accounts.get("deployer")!;
const aiCompany1 = accounts.get("wallet_1")!;
const aiCompany2 = accounts.get("wallet_2")!;
const dataProvider = accounts.get("wallet_3")!;

describe("Training Credits NFT Contract", () => {
  
  it("sets credit price", () => {
    const { result } = simnet.callPublicFn(
      "training-credits-nft",
      "set-credit-price",
      [Cl.uint(2000000)],
      deployer
    );
    expect(result).toBeOk(Cl.bool(true));

    const price = simnet.callReadOnlyFn(
      "training-credits-nft",
      "get-credit-price",
      [],
      deployer
    );
    expect(price.result).toBeUint(2000000);
  });

  it("registers AI company", () => {
    const { result } = simnet.callPublicFn(
      "training-credits-nft",
      "register-company",
      [Cl.principal(aiCompany1), Cl.stringAscii("OpenAI Corp")],
      deployer
    );
    expect(result).toBeOk(Cl.bool(true));
  });

  it("verifies company registration", () => {
    simnet.callPublicFn(
      "training-credits-nft",
      "register-company",
      [Cl.principal(aiCompany1), Cl.stringAscii("Anthropic")],
      deployer
    );

    const isVerified = simnet.callReadOnlyFn(
      "training-credits-nft",
      "is-verified-company",
      [Cl.principal(aiCompany1)],
      deployer
    );
    expect(isVerified.result).toBeBool(true);
  });

  it("registers data provider", () => {
    const { result } = simnet.callPublicFn(
      "training-credits-nft",
      "register-data-provider",
      [Cl.principal(dataProvider), Cl.stringAscii("Data Commons Inc")],
      deployer
    );
    expect(result).toBeOk(Cl.bool(true));

    const providerInfo = simnet.callReadOnlyFn(
      "training-credits-nft",
      "get-data-provider",
      [Cl.principal(dataProvider)],
      deployer
    );
    expect(providerInfo.result).toBeSome(
      Cl.tuple({
        "provider-name": Cl.stringAscii("Data Commons Inc"),
        "total-credits-issued": Cl.uint(0),
        "total-revenue": Cl.uint(0),
        "is-active": Cl.bool(true)
      })
    );
  });

  it("mints training credit NFT", () => {
    // Register company first
    simnet.callPublicFn(
      "training-credits-nft",
      "register-company",
      [Cl.principal(aiCompany1), Cl.stringAscii("DeepMind")],
      deployer
    );

    // Mint credit
    const { result } = simnet.callPublicFn(
      "training-credits-nft",
      "mint-credit",
      [
        Cl.principal(aiCompany1),
        Cl.stringAscii("Dataset: ImageNet 2024"),
        Cl.uint(100),
        Cl.uint(1000) // Expiry duration
      ],
      dataProvider
    );
    expect(result).toBeOk(Cl.uint(1));
  });

  it("retrieves credit metadata", () => {
    // Setup
    simnet.callPublicFn(
      "training-credits-nft",
      "register-company",
      [Cl.principal(aiCompany1), Cl.stringAscii("AI Labs")],
      deployer
    );

    simnet.callPublicFn(
      "training-credits-nft",
      "mint-credit",
      [
        Cl.principal(aiCompany1),
        Cl.stringAscii("Medical Dataset"),
        Cl.uint(50),
        Cl.uint(500)
      ],
      dataProvider
    );

    // Check metadata
    const metadata = simnet.callReadOnlyFn(
      "training-credits-nft",
      "get-credit-metadata",
      [Cl.uint(1)],
      deployer
    );

    expect(metadata.result).toBeSome(
      Cl.tuple({
        issuer: Cl.principal(dataProvider),
        "ai-company": Cl.principal(aiCompany1),
        "data-source": Cl.stringAscii("Medical Dataset"),
        "credit-amount": Cl.uint(50),
        "issue-time": Cl.uint(0),
        "expiry-time": Cl.uint(500),
        "is-burned": Cl.bool(false),
        "burn-time": Cl.none()
      })
    );
  });

  it("creates credit bundle with discount", () => {
    const { result } = simnet.callPublicFn(
      "training-credits-nft",
      "create-bundle",
      [
        Cl.stringAscii("Enterprise Bundle"),
        Cl.uint(1000),
        Cl.uint(20) // 20% discount
      ],
      deployer
    );
    expect(result).toBeOk(Cl.uint(1));
  });

  it("calculates bundle price with discount", () => {
    // Create bundle
    simnet.callPublicFn(
      "training-credits-nft",
      "create-bundle",
      [
        Cl.stringAscii("Startup Bundle"),
        Cl.uint(100),
        Cl.uint(10) // 10% discount
      ],
      deployer
    );

    // Price should be: 100 * 1000000 * 0.9 = 90000000
    const price = simnet.callReadOnlyFn(
      "training-credits-nft",
      "calculate-bundle-price",
      [Cl.uint(1)],
      deployer
    );
    expect(price.result).toBeSome(Cl.uint(90000000));
  });

  it("mints credit bundle", () => {
    // Setup
    simnet.callPublicFn(
      "training-credits-nft",
      "register-company",
      [Cl.principal(aiCompany1), Cl.stringAscii("Tech AI")],
      deployer
    );

    simnet.callPublicFn(
      "training-credits-nft",
      "create-bundle",
      [
        Cl.stringAscii("Pro Bundle"),
        Cl.uint(500),
        Cl.uint(15)
      ],
      deployer
    );

    // Mint bundle
    const { result } = simnet.callPublicFn(
      "training-credits-nft",
      "mint-bundle",
      [
        Cl.principal(aiCompany1),
        Cl.uint(1),
        Cl.stringAscii("Text Dataset 2024"),
        Cl.uint(2000)
      ],
      dataProvider
    );
    expect(result).toBeOk(Cl.uint(1));
  });

  it("burns training credit", () => {
    // Setup
    simnet.callPublicFn(
      "training-credits-nft",
      "register-company",
      [Cl.principal(aiCompany1), Cl.stringAscii("ML Company")],
      deployer
    );

    simnet.callPublicFn(
      "training-credits-nft",
      "mint-credit",
      [
        Cl.principal(aiCompany1),
        Cl.stringAscii("Audio Dataset"),
        Cl.uint(200),
        Cl.uint(5000)
      ],
      dataProvider
    );

    // Burn credit
    const { result } = simnet.callPublicFn(
      "training-credits-nft",
      "burn-credit",
      [
        Cl.uint(1),
        Cl.stringAscii("Training GPT-5 on licensed audio data"),
        Cl.stringAscii("GPT-5 Audio Model v1.0")
      ],
      aiCompany1
    );
    expect(result).toBeOk(Cl.bool(true));
  });

  it("records burn details", () => {
    // Setup
    simnet.callPublicFn(
      "training-credits-nft",
      "register-company",
      [Cl.principal(aiCompany1), Cl.stringAscii("Vision AI")],
      deployer
    );

    simnet.callPublicFn(
      "training-credits-nft",
      "mint-credit",
      [
        Cl.principal(aiCompany1),
        Cl.stringAscii("Video Dataset"),
        Cl.uint(300),
        Cl.uint(3000)
      ],
      dataProvider
    );

    simnet.callPublicFn(
      "training-credits-nft",
      "burn-credit",
      [
        Cl.uint(1),
        Cl.stringAscii("Video understanding model training"),
        Cl.stringAscii("VisionAI v2.0")
      ],
      aiCompany1
    );

    // Check burn record
    const burnRecord = simnet.callReadOnlyFn(
      "training-credits-nft",
      "get-burn-record",
      [Cl.uint(1)],
      deployer
    );

    expect(burnRecord.result).toBeSome(
      Cl.tuple({
        "burned-by": Cl.principal(aiCompany1),
        "burn-time": Cl.uint(0),
        "data-used": Cl.stringAscii("Video understanding model training"),
        "model-info": Cl.stringAscii("VisionAI v2.0")
      })
    );
  });

  it("prevents double burning", () => {
    // Setup
    simnet.callPublicFn(
      "training-credits-nft",
      "register-company",
      [Cl.principal(aiCompany1), Cl.stringAscii("NLP Corp")],
      deployer
    );

    simnet.callPublicFn(
      "training-credits-nft",
      "mint-credit",
      [
        Cl.principal(aiCompany1),
        Cl.stringAscii("Text Corpus"),
        Cl.uint(150),
        Cl.uint(4000)
      ],
      dataProvider
    );

    // First burn
    simnet.callPublicFn(
      "training-credits-nft",
      "burn-credit",
      [
        Cl.uint(1),
        Cl.stringAscii("LLM training"),
        Cl.stringAscii("Model v1")
      ],
      aiCompany1
    );

    // Second burn should fail
    const { result } = simnet.callPublicFn(
      "training-credits-nft",
      "burn-credit",
      [
        Cl.uint(1),
        Cl.stringAscii("Another training"),
        Cl.stringAscii("Model v2")
      ],
      aiCompany1
    );
    expect(result).toBeErr(Cl.uint(107)); // err-already-burned
  });

  it("transfers credit between companies", () => {
    // Setup
    simnet.callPublicFn(
      "training-credits-nft",
      "register-company",
      [Cl.principal(aiCompany1), Cl.stringAscii("Company A")],
      deployer
    );

    simnet.callPublicFn(
      "training-credits-nft",
      "register-company",
      [Cl.principal(aiCompany2), Cl.stringAscii("Company B")],
      deployer
    );

    simnet.callPublicFn(
      "training-credits-nft",
      "mint-credit",
      [
        Cl.principal(aiCompany1),
        Cl.stringAscii("Shared Dataset"),
        Cl.uint(250),
        Cl.uint(6000)
      ],
      dataProvider
    );

    // Transfer
    const { result } = simnet.callPublicFn(
      "training-credits-nft",
      "transfer",
      [
        Cl.uint(1),
        Cl.principal(aiCompany1),
        Cl.principal(aiCompany2)
      ],
      aiCompany1
    );
    expect(result).toBeOk(Cl.bool(true));

    // Check new owner
    const owner = simnet.callReadOnlyFn(
      "training-credits-nft",
      "get-owner",
      [Cl.uint(1)],
      deployer
    );
    expect(owner.result).toBeOk(Cl.some(Cl.principal(aiCompany2)));
  });

  it("records usage statistics", () => {
    simnet.callPublicFn(
      "training-credits-nft",
      "register-company",
      [Cl.principal(aiCompany1), Cl.stringAscii("Stats Company")],
      deployer
    );

    const { result } = simnet.callPublicFn(
      "training-credits-nft",
      "record-usage",
      [
        Cl.principal(aiCompany1),
        Cl.uint(202401), // Period: Jan 2024
        Cl.uint(500),
        Cl.uint(1000000)
      ],
      aiCompany1
    );
    expect(result).toBeOk(Cl.bool(true));

    const stats = simnet.callReadOnlyFn(
      "training-credits-nft",
      "get-usage-stats",
      [Cl.principal(aiCompany1), Cl.uint(202401)],
      deployer
    );

    expect(stats.result).toBeSome(
      Cl.tuple({
        "credits-used": Cl.uint(500),
        "models-trained": Cl.uint(1),
        "data-volume": Cl.uint(1000000)
      })
    );
  });

  it("verifies compliance", () => {
    // Setup
    simnet.callPublicFn(
      "training-credits-nft",
      "register-company",
      [Cl.principal(aiCompany1), Cl.stringAscii("Compliance Test")],
      deployer
    );

    simnet.callPublicFn(
      "training-credits-nft",
      "mint-credit",
      [
        Cl.principal(aiCompany1),
        Cl.stringAscii("Compliance Dataset"),
        Cl.uint(100),
        Cl.uint(7000)
      ],
      dataProvider
    );

    simnet.callPublicFn(
      "training-credits-nft",
      "burn-credit",
      [
        Cl.uint(1),
        Cl.stringAscii("Compliance training"),
        Cl.stringAscii("Model A")
      ],
      aiCompany1
    );

    // Check compliance (should pass for 100 credits)
    const isCompliant = simnet.callReadOnlyFn(
      "training-credits-nft",
      "verify-compliance",
      [Cl.principal(aiCompany1), Cl.uint(100)],
      deployer
    );
    expect(isCompliant.result).toBeBool(true);

    // Check compliance (should fail for 200 credits)
    const notCompliant = simnet.callReadOnlyFn(
      "training-credits-nft",
      "verify-compliance",
      [Cl.principal(aiCompany1), Cl.uint(200)],
      deployer
    );
    expect(notCompliant.result).toBeBool(false);
  });

  it("retrieves total statistics", () => {
    const stats = simnet.callReadOnlyFn(
      "training-credits-nft",
      "get-total-stats",
      [],
      deployer
    );

    expect(stats.result).toBeTuple({
      "total-minted": Cl.uint(0),
      "total-burned": Cl.uint(0),
      "total-revenue": Cl.uint(0),
      "current-price": Cl.uint(1000000),
      "active-credits": Cl.uint(0)
    });
  });

  it("gets active credits for company", () => {
    // Setup
    simnet.callPublicFn(
      "training-credits-nft",
      "register-company",
      [Cl.principal(aiCompany1), Cl.stringAscii("Active Credits Test")],
      deployer
    );

    simnet.callPublicFn(
      "training-credits-nft",
      "mint-credit",
      [
        Cl.principal(aiCompany1),
        Cl.stringAscii("Dataset A"),
        Cl.uint(500),
        Cl.uint(8000)
      ],
      dataProvider
    );

    simnet.callPublicFn(
      "training-credits-nft",
      "mint-credit",
      [
        Cl.principal(aiCompany1),
        Cl.stringAscii("Dataset B"),
        Cl.uint(300),
        Cl.uint(8000)
      ],
      dataProvider
    );

    // Burn one
    simnet.callPublicFn(
      "training-credits-nft",
      "burn-credit",
      [Cl.uint(1), Cl.stringAscii("Training"), Cl.stringAscii("Model")],
      aiCompany1
    );

    // Should have 300 active credits left
    const activeCredits = simnet.callReadOnlyFn(
      "training-credits-nft",
      "get-active-credits",
      [Cl.principal(aiCompany1)],
      deployer
    );
    expect(activeCredits.result).toBeUint(300);
  });
});