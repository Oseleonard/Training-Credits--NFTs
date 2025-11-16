;; Training Credits NFT Contract
;; NFTs that AI companies must purchase and burn to train models on licensed data

;; Constants
(define-constant contract-owner tx-sender)
(define-constant err-owner-only (err u100))
(define-constant err-not-found (err u101))
(define-constant err-unauthorized (err u102))
(define-constant err-insufficient-balance (err u103))
(define-constant err-already-exists (err u104))
(define-constant err-invalid-amount (err u105))
(define-constant err-not-burnable (err u106))
(define-constant err-already-burned (err u107))
(define-constant err-insufficient-credits (err u108))
(define-constant err-invalid-price (err u109))
(define-constant err-transfer-failed (err u110))

;; NFT Definition
(define-non-fungible-token training-credit uint)

;; Data Variables
(define-data-var last-token-id uint u0)
(define-data-var credit-price uint u1000000) ;; Price per credit in microSTX
(define-data-var total-minted uint u0)
(define-data-var total-burned uint u0)
(define-data-var total-revenue uint u0)

;; Credit metadata and tracking
(define-map credit-metadata
  uint
  {
    issuer: principal,
    ai-company: principal,
    data-source: (string-ascii 200),
    credit-amount: uint,
    issue-time: uint,
    expiry-time: uint,
    is-burned: bool,
    burn-time: (optional uint)
  }
)

;; AI Company registry and verification
(define-map verified-companies
  principal
  {
    company-name: (string-ascii 100),
    is-verified: bool,
    total-purchased: uint,
    total-burned: uint,
    registration-time: uint
  }
)

;; Data provider registry
(define-map data-providers
  principal
  {
    provider-name: (string-ascii 100),
    total-credits-issued: uint,
    total-revenue: uint,
    is-active: bool
  }
)

;; Burn records for auditing
(define-map burn-records
  uint
  {
    burned-by: principal,
    burn-time: uint,
    data-used: (string-ascii 500),
    model-info: (string-ascii 200)
  }
)

;; Credit bundles for bulk purchases
(define-map credit-bundles
  uint
  {
    bundle-name: (string-ascii 100),
    credit-count: uint,
    price: uint,
    discount-percentage: uint,
    is-active: bool
  }
)

(define-data-var bundle-count uint u0)

;; Usage tracking per company
(define-map company-usage-stats
  {company: principal, period: uint}
  {
    credits-used: uint,
    models-trained: uint,
    data-volume: uint
  }
)

;; Read-only functions

(define-read-only (get-last-token-id)
  (var-get last-token-id)
)

(define-read-only (get-token-uri (token-id uint))
  (ok (some (concat "ipfs://training-credit/" (uint-to-ascii token-id))))
)

(define-read-only (get-owner (token-id uint))
  (ok (nft-get-owner? training-credit token-id))
)

(define-read-only (get-credit-metadata (token-id uint))
  (map-get? credit-metadata token-id)
)

(define-read-only (get-company-info (company principal))
  (map-get? verified-companies company)
)

(define-read-only (get-data-provider (provider principal))
  (map-get? data-providers provider)
)

(define-read-only (get-burn-record (token-id uint))
  (map-get? burn-records token-id)
)

(define-read-only (get-credit-price)
  (var-get credit-price)
)

(define-read-only (get-total-stats)
  {
    total-minted: (var-get total-minted),
    total-burned: (var-get total-burned),
    total-revenue: (var-get total-revenue),
    current-price: (var-get credit-price),
    active-credits: (- (var-get total-minted) (var-get total-burned))
  }
)

(define-read-only (is-verified-company (company principal))
  (match (get-company-info company)
    info (get is-verified info)
    false
  )
)

(define-read-only (get-bundle (bundle-id uint))
  (map-get? credit-bundles bundle-id)
)

(define-read-only (calculate-bundle-price (bundle-id uint))
  (match (get-bundle bundle-id)
    bundle (let
      (
        (base-price (* (get credit-count bundle) (var-get credit-price)))
        (discount (get discount-percentage bundle))
      )
      (some (- base-price (/ (* base-price discount) u100)))
    )
    none
  )
)

;; Helper function to convert uint to ascii (simplified)
(define-private (uint-to-ascii (value uint))
  "metadata"
)

;; Admin functions

(define-public (set-credit-price (new-price uint))
  (begin
    (asserts! (is-eq tx-sender contract-owner) err-owner-only)
    (asserts! (> new-price u0) err-invalid-price)
    (var-set credit-price new-price)
    (ok true)
  )
)

(define-public (register-company 
  (company principal)
  (company-name (string-ascii 100)))
  (let
    (
      (current-time burn-block-height)
    )
    (asserts! (is-eq tx-sender contract-owner) err-owner-only)
    (asserts! (is-none (get-company-info company)) err-already-exists)
    
    (map-set verified-companies company {
      company-name: company-name,
      is-verified: true,
      total-purchased: u0,
      total-burned: u0,
      registration-time: current-time
    })
    (ok true)
  )
)

(define-public (register-data-provider
  (provider principal)
  (provider-name (string-ascii 100)))
  (begin
    (asserts! (is-eq tx-sender contract-owner) err-owner-only)
    
    (map-set data-providers provider {
      provider-name: provider-name,
      total-credits-issued: u0,
      total-revenue: u0,
      is-active: true
    })
    (ok true)
  )
)

(define-public (create-bundle
  (bundle-name (string-ascii 100))
  (credit-count uint)
  (discount-percentage uint))
  (let
    (
      (new-bundle-id (+ (var-get bundle-count) u1))
      (base-price (* credit-count (var-get credit-price)))
      (discounted-price (- base-price (/ (* base-price discount-percentage) u100)))
    )
    (asserts! (is-eq tx-sender contract-owner) err-owner-only)
    (asserts! (> credit-count u0) err-invalid-amount)
    (asserts! (<= discount-percentage u100) err-invalid-amount)
    
    (map-set credit-bundles new-bundle-id {
      bundle-name: bundle-name,
      credit-count: credit-count,
      price: discounted-price,
      discount-percentage: discount-percentage,
      is-active: true
    })
    
    (var-set bundle-count new-bundle-id)
    (ok new-bundle-id)
  )
)

;; Minting functions

(define-public (mint-credit
  (ai-company principal)
  (data-source (string-ascii 200))
  (credit-amount uint)
  (expiry-duration uint))
  (let
    (
      (new-token-id (+ (var-get last-token-id) u1))
      (current-time burn-block-height)
      (cost (* credit-amount (var-get credit-price)))
    )
    (asserts! (is-verified-company ai-company) err-unauthorized)
    
    ;; Transfer payment
    (try! (stx-transfer? cost tx-sender (as-contract tx-sender)))
    
    ;; Mint NFT
    (try! (nft-mint? training-credit new-token-id ai-company))
    
    ;; Store metadata
    (map-set credit-metadata new-token-id {
      issuer: tx-sender,
      ai-company: ai-company,
      data-source: data-source,
      credit-amount: credit-amount,
      issue-time: current-time,
      expiry-time: (+ current-time expiry-duration),
      is-burned: false,
      burn-time: none
    })
    
    ;; Update stats
    (var-set last-token-id new-token-id)
    (var-set total-minted (+ (var-get total-minted) u1))
    (var-set total-revenue (+ (var-get total-revenue) cost))
    
    ;; Update company stats
    (match (get-company-info ai-company)
      company-info (map-set verified-companies ai-company
        (merge company-info {
          total-purchased: (+ (get total-purchased company-info) credit-amount)
        })
      )
      false
    )
    
    ;; Update provider stats if applicable
    (match (get-data-provider tx-sender)
      provider-info (map-set data-providers tx-sender
        (merge provider-info {
          total-credits-issued: (+ (get total-credits-issued provider-info) credit-amount),
          total-revenue: (+ (get total-revenue provider-info) cost)
        })
      )
      false
    )
    
    (ok new-token-id)
  )
)

(define-public (mint-bundle
  (ai-company principal)
  (bundle-id uint)
  (data-source (string-ascii 200))
  (expiry-duration uint))
  (let
    (
      (bundle (unwrap! (get-bundle bundle-id) err-not-found))
      (bundle-price (unwrap! (calculate-bundle-price bundle-id) err-invalid-price))
    )
    (asserts! (get is-active bundle) err-not-found)
    (asserts! (is-verified-company ai-company) err-unauthorized)
    
    ;; Transfer payment
    (try! (stx-transfer? bundle-price tx-sender (as-contract tx-sender)))
    
    ;; Mint credit with bundle amount
    (mint-credit ai-company data-source (get credit-count bundle) expiry-duration)
  )
)

;; Burn functions

(define-public (burn-credit
  (token-id uint)
  (data-used (string-ascii 500))
  (model-info (string-ascii 200)))
  (let
    (
      (credit-info (unwrap! (get-credit-metadata token-id) err-not-found))
      (current-time burn-block-height)
      (owner (unwrap! (nft-get-owner? training-credit token-id) err-not-found))
    )
    (asserts! (is-eq tx-sender owner) err-unauthorized)
    (asserts! (not (get is-burned credit-info)) err-already-burned)
    (asserts! (< current-time (get expiry-time credit-info)) err-not-burnable)
    
    ;; Burn NFT
    (try! (nft-burn? training-credit token-id owner))
    
    ;; Update metadata
    (map-set credit-metadata token-id
      (merge credit-info {
        is-burned: true,
        burn-time: (some current-time)
      })
    )
    
    ;; Record burn details
    (map-set burn-records token-id {
      burned-by: tx-sender,
      burn-time: current-time,
      data-used: data-used,
      model-info: model-info
    })
    
    ;; Update stats
    (var-set total-burned (+ (var-get total-burned) u1))
    
    ;; Update company burn stats
    (match (get-company-info tx-sender)
      company-info (map-set verified-companies tx-sender
        (merge company-info {
          total-burned: (+ (get total-burned company-info) (get credit-amount credit-info))
        })
      )
      false
    )
    
    (ok true)
  )
)

(define-public (batch-burn-credits
  (token-ids (list 50 uint))
  (data-used (string-ascii 500))
  (model-info (string-ascii 200)))
  (begin
    (asserts! (is-verified-company tx-sender) err-unauthorized)
    (ok (map burn-single-credit token-ids))
  )
)

(define-private (burn-single-credit (token-id uint))
  (match (burn-credit token-id "Batch burn" "AI Model Training")
    success true
    error false
  )
)

;; Transfer function (before burning)

(define-public (transfer
  (token-id uint)
  (sender principal)
  (recipient principal))
  (let
    (
      (credit-info (unwrap! (get-credit-metadata token-id) err-not-found))
    )
    (asserts! (is-eq tx-sender sender) err-unauthorized)
    (asserts! (not (get is-burned credit-info)) err-already-burned)
    (asserts! (is-verified-company recipient) err-unauthorized)
    
    (try! (nft-transfer? training-credit token-id sender recipient))
    
    ;; Update metadata with new company
    (map-set credit-metadata token-id
      (merge credit-info {ai-company: recipient})
    )
    
    (ok true)
  )
)

;; Revenue distribution

(define-public (withdraw-revenue (amount uint) (recipient principal))
  (begin
    (asserts! (is-eq tx-sender contract-owner) err-owner-only)
    (asserts! (<= amount (stx-get-balance (as-contract tx-sender))) err-insufficient-balance)
    
    (as-contract (stx-transfer? amount tx-sender recipient))
  )
)

(define-public (distribute-to-provider (provider principal) (amount uint))
  (let
    (
      (provider-info (unwrap! (get-data-provider provider) err-not-found))
    )
    (asserts! (is-eq tx-sender contract-owner) err-owner-only)
    (asserts! (get is-active provider-info) err-unauthorized)
    
    (as-contract (stx-transfer? amount tx-sender provider))
  )
)

;; Usage tracking

(define-public (record-usage
  (company principal)
  (period uint)
  (credits-used uint)
  (data-volume uint))
  (let
    (
      (existing-stats (default-to 
        {credits-used: u0, models-trained: u0, data-volume: u0}
        (map-get? company-usage-stats {company: company, period: period})
      ))
    )
    (asserts! (or
      (is-eq tx-sender contract-owner)
      (is-eq tx-sender company)
    ) err-unauthorized)
    
    (map-set company-usage-stats {company: company, period: period}
      {
        credits-used: (+ (get credits-used existing-stats) credits-used),
        models-trained: (+ (get models-trained existing-stats) u1),
        data-volume: (+ (get data-volume existing-stats) data-volume)
      }
    )
    (ok true)
  )
)

(define-read-only (get-usage-stats (company principal) (period uint))
  (map-get? company-usage-stats {company: company, period: period})
)

;; Compliance functions

(define-read-only (verify-compliance (company principal) (required-credits uint))
  (match (get-company-info company)
    company-info (>= (get total-burned company-info) required-credits)
    false
  )
)

(define-read-only (get-active-credits (company principal))
  (match (get-company-info company)
    company-info (- (get total-purchased company-info) (get total-burned company-info))
    u0
  )
)