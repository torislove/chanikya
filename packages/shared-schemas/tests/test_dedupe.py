from shared_schemas.dedupe import (
    Candidate,
    domain_root,
    evaluate,
    name_similarity,
    normalize_name,
)


def test_domain_root_handles_multi_part_suffixes():
    assert domain_root("https://www.example.co.uk/about") == "example.co.uk"
    assert domain_root("example.com") == "example.com"
    assert domain_root("http://shop.example.com.au/") == "example.com.au"
    assert domain_root("not a domain") is None
    assert domain_root(None) is None


def test_name_normalisation_drops_legal_suffixes():
    assert normalize_name("Acme Packaging Pvt. Ltd.") == "acme packaging"
    assert normalize_name("ACME  Packaging LLC") == "acme packaging"
    assert name_similarity("Acme Packaging Pvt Ltd", "Acme Packaging") == 1.0
    assert name_similarity("Acme Packaging", "Zenith Textiles") == 0.0


def test_same_phone_merges():
    left = Candidate(phone_e164="+919876543210", name="Acme Packaging")
    right = Candidate(phone_e164="+919876543210", name="Acme Packagers")
    assert evaluate(left, right).action == "merge"


def test_different_businesses_stay_separate():
    left = Candidate(phone_e164="+919876543210", name="Acme Packaging", city="Pune")
    right = Candidate(phone_e164="+919812345678", name="Zenith Textiles", city="Surat")
    decision = evaluate(left, right)
    assert decision.action == "separate"
    assert decision.score < 0.5


def test_same_domain_far_apart_is_a_chain_not_a_duplicate():
    left = Candidate(
        domain_root="acme.com", name="Acme Packaging", lat=12.97, lon=77.59
    )
    right = Candidate(
        domain_root="acme.com", name="Acme Packaging", lat=28.61, lon=77.20
    )
    decision = evaluate(left, right)
    assert decision.action == "review"
    assert "shared domain too far apart" in decision.explain()


def test_near_duplicate_names_in_same_city_need_review_not_merge():
    left = Candidate(name="Sunrise Dental Clinic", city="Sydney", lat=-33.8688, lon=151.2093)
    right = Candidate(name="Sunrise Dental Care", city="Sydney", lat=-33.8690, lon=151.2100)
    decision = evaluate(left, right)
    assert decision.action in {"review", "separate"}
    assert decision.action != "merge"
