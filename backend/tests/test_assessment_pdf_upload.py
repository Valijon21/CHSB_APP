import uuid
from fastapi.testclient import TestClient


def test_upload_and_stream_original_assessment_pdf_and_answer_key(
    client: TestClient,
    teacher_headers: dict[str, str],
):
    uid = uuid.uuid4().hex[:6].upper()
    create_res = client.post(
        "/api/v1/assessments",
        headers=teacher_headers,
        json={
            "code": f"CHSB-PDF-{uid}",
            "title": "PDF Split-Screen 1-ChSB",
            "subject": "Informatika",
            "subjectCode": "INF",
            "gradeLevel": 10,
            "quarter": 1,
            "assessmentType": "CHSB",
            "totalQuestions": 3,
            "maxScore": 40.0,
            "answerKey": "1-B, 2-C, 3-A",
        },
    )
    assert create_res.status_code == 200, create_res.text
    asm_id = create_res.json()["id"]
    assert create_res.json()["hasPdf"] is False

    # Reject non-PDF binary
    bad_up = client.post(
        f"/api/v1/assessments/{asm_id}/pdf",
        headers=teacher_headers,
        files={"file": ("not_pdf.txt", b"hello world", "text/plain")},
    )
    assert bad_up.status_code == 400

    # Upload real PDF payload
    sample_pdf = b"%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF"
    up_res = client.post(
        f"/api/v1/assessments/{asm_id}/pdf",
        headers=teacher_headers,
        files={"file": ("10-sinf BSB_1.pdf", sample_pdf, "application/pdf")},
    )
    assert up_res.status_code == 200, up_res.text
    up_json = up_res.json()
    assert up_json["hasPdf"] is True
    assert up_json["sourcePdfUrl"] == f"/api/v1/assessments/{asm_id}/pdf"
    assert up_json["sourcePdfSize"] == len(sample_pdf)

    # Verify detail includes PDF metadata & answerKey was applied
    detail_res = client.get(f"/api/v1/assessments/{asm_id}", headers=teacher_headers)
    assert detail_res.status_code == 200
    detail = detail_res.json()
    assert detail["hasPdf"] is True
    assert detail["questions"][0]["correctOptionId"] == "opt-b"
    assert detail["questions"][1]["correctOptionId"] == "opt-c"
    assert detail["questions"][2]["correctOptionId"] == "opt-a"

    # Stream inline PDF back as teacher (and verify student token works too)
    pdf_res = client.get(f"/api/v1/assessments/{asm_id}/pdf", headers=teacher_headers)
    assert pdf_res.status_code == 200
    assert pdf_res.headers["content-type"] == "application/pdf"
    assert pdf_res.content == sample_pdf

    # Verify student admission token can also stream the PDF
    verify_res = client.post(
        "/api/v1/auth/admission/verify",
        json={"tenantSlug": "al-xorazmiy", "rosterCode": "STU-1101"},
    )
    if verify_res.status_code == 200 and verify_res.json().get("success"):
        stu_tok = verify_res.json()["sessionToken"]
        stu_pdf = client.get(
            f"/api/v1/assessments/{asm_id}/pdf",
            headers={"Authorization": f"Bearer {stu_tok}"},
        )
        assert stu_pdf.status_code == 200
        assert stu_pdf.content == sample_pdf


def test_schema_sync_includes_assessment_pdf_columns():
    from backend.app.db.schema_sync import _REQUIRED_COLUMNS

    cols = {(table, col): (pg_def, sqlite_def) for table, col, pg_def, sqlite_def in _REQUIRED_COLUMNS}
    assert ("assessments", "source_pdf_data") in cols
    assert cols[("assessments", "source_pdf_data")] == ("BYTEA", "BLOB")
    assert ("assessments", "source_pdf_name") in cols
    assert ("assessments", "source_pdf_size") in cols


def test_assessment_edit_delete_and_reject_empty_fake_exam(
    client: TestClient,
    teacher_headers: dict[str, str],
):
    # Reject empty / fake template creation when neither questions nor PDF/answerKey provided
    bad_res = client.post(
        "/api/v1/assessments",
        headers=teacher_headers,
        json={
            "title": "Toqima test",
            "subject": "Matematika",
            "gradeLevel": 10,
            "quarter": 1,
            "assessmentType": "CHSB",
            "totalQuestions": 15,
            "maxScore": 40.0,
        },
    )
    assert bad_res.status_code == 400

    # Create a real PDF-mode assessment
    uid = uuid.uuid4().hex[:6].upper()
    create_res = client.post(
        "/api/v1/assessments",
        headers=teacher_headers,
        json={
            "code": f"BSB-CRUD-{uid}",
            "title": "Tahrirlanadigan BSB",
            "subject": "Informatika",
            "gradeLevel": 9,
            "quarter": 1,
            "assessmentType": "BSB",
            "totalQuestions": 5,
            "maxScore": 50.0,
            "allowPdfTemplate": True,
        },
    )
    assert create_res.status_code == 200, create_res.text
    asm_id = create_res.json()["id"]

    # Edit via PATCH
    patch_res = client.patch(
        f"/api/v1/assessments/{asm_id}",
        headers=teacher_headers,
        json={"title": "Yangilangan 9-sinf BSB", "durationMinutes": 45},
    )
    assert patch_res.status_code == 200, patch_res.text
    assert patch_res.json()["title"] == "Yangilangan 9-sinf BSB"
    assert patch_res.json()["durationMinutes"] == 45

    # Delete via DELETE
    del_res = client.delete(f"/api/v1/assessments/{asm_id}", headers=teacher_headers)
    assert del_res.status_code == 200, del_res.text
    assert del_res.json()["success"] is True

    get_after = client.get(f"/api/v1/assessments/{asm_id}", headers=teacher_headers)
    assert get_after.status_code == 404


def test_teacher_assessment_ownership_isolation(
    client: TestClient,
    teacher_headers: dict[str, str],
):
    # Create a second teacher in the same tenant via admin login
    admin_res = client.post(
        "/api/v1/auth/login",
        json={"username": "admin_ax", "password": "Secret123!"},
    )
    assert admin_res.status_code == 200, admin_res.text
    admin_headers = {"Authorization": f"Bearer {admin_res.json()['access_token']}"}

    uid = uuid.uuid4().hex[:6].upper()
    second_teacher_res = client.post(
        "/api/v1/teachers",
        headers=admin_headers,
        json={
            "schoolId": "school-ax-1",
            "tenantSlug": "al-xorazmiy",
            "fullName": f"Boshqa Oqituvchi {uid}",
            "subject": "Fizika",
            "qualification": "oliy",
            "assignedClassIds": [],
            "phone": "+998901112233",
            "username": f"teacher2_{uid.lower()}",
            "password": "Secret123!",
        },
    )
    assert second_teacher_res.status_code == 200, second_teacher_res.text

    login2 = client.post(
        "/api/v1/auth/login",
        json={"username": f"teacher2_{uid.lower()}", "password": "Secret123!"},
    )
    assert login2.status_code == 200, login2.text
    t2_headers = {"Authorization": f"Bearer {login2.json()['access_token']}"}

    # Teacher 1 creates an assessment
    c1 = client.post(
        "/api/v1/assessments",
        headers=teacher_headers,
        json={
            "code": f"OWN-T1-{uid}",
            "title": "T1 Maxsus Imtihon",
            "subject": "Informatika",
            "gradeLevel": 10,
            "quarter": 1,
            "assessmentType": "BSB",
            "totalQuestions": 2,
            "maxScore": 50.0,
            "allowPdfTemplate": True,
        },
    )
    assert c1.status_code == 200, c1.text
    t1_asm_id = c1.json()["id"]

    # Teacher 1 sees it; Teacher 2 does NOT see it in catalog
    t1_ids = {a["id"] for a in client.get("/api/v1/assessments", headers=teacher_headers).json()}
    t2_ids = {a["id"] for a in client.get("/api/v1/assessments", headers=t2_headers).json()}
    assert t1_asm_id in t1_ids
    assert t1_asm_id not in t2_ids

    # Teacher 2 cannot read detail, stats, edit, or delete Teacher 1's assessment
    assert client.get(f"/api/v1/assessments/{t1_asm_id}", headers=t2_headers).status_code == 403
    assert client.get(f"/api/v1/assessments/{t1_asm_id}/stats", headers=t2_headers).status_code == 403
    assert client.patch(f"/api/v1/assessments/{t1_asm_id}", headers=t2_headers, json={"title": "Buzish"}).status_code == 403
    assert client.delete(f"/api/v1/assessments/{t1_asm_id}", headers=t2_headers).status_code == 403

    # Cleanup
    assert client.delete(f"/api/v1/assessments/{t1_asm_id}", headers=teacher_headers).status_code == 200


def test_class_targeted_assessment_roster_admission(
    client: TestClient,
    teacher_headers: dict[str, str],
):
    uid = uuid.uuid4().hex[:6].upper()

    # Create two Grade-10 classes: 10-A and 10-B
    c10a = client.post(
        "/api/v1/classes",
        headers=teacher_headers,
        json={
            "schoolId": "school-ax-1",
            "tenantSlug": "al-xorazmiy",
            "name": f"10-A-{uid}",
            "gradeLevel": 10,
            "shift": 1,
            "academicYear": "2026-2027",
        },
    )
    c10b = client.post(
        "/api/v1/classes",
        headers=teacher_headers,
        json={
            "schoolId": "school-ax-1",
            "tenantSlug": "al-xorazmiy",
            "name": f"10-B-{uid}",
            "gradeLevel": 10,
            "shift": 1,
            "academicYear": "2026-2027",
        },
    )
    assert c10a.status_code == 200 and c10b.status_code == 200
    cls_10a_id = c10a.json()["id"]
    cls_10b_id = c10b.json()["id"]

    s10a = client.post(
        "/api/v1/students",
        headers=teacher_headers,
        json={
            "tenantSlug": "al-xorazmiy",
            "schoolId": "school-ax-1",
            "classGroupId": cls_10a_id,
            "firstName": "Aziz",
            "lastName": "Karimov",
            "gender": "M",
            "birthDate": "2009-03-01",
            "status": "eligible",
            "group": "1-guruh",
            "rosterCode": f"STU-10A-{uid}",
        },
    )
    s10b = client.post(
        "/api/v1/students",
        headers=teacher_headers,
        json={
            "tenantSlug": "al-xorazmiy",
            "schoolId": "school-ax-1",
            "classGroupId": cls_10b_id,
            "firstName": "Nodir",
            "lastName": "Alimov",
            "gender": "M",
            "birthDate": "2009-04-01",
            "status": "eligible",
            "group": "1-guruh",
            "rosterCode": f"STU-10B-{uid}",
        },
    )
    assert s10a.status_code == 200 and s10b.status_code == 200

    # Create assessment targeted ONLY to 10-A (with 25 maxScore BSB algebra format)
    asm_resp = client.post(
        "/api/v1/assessments",
        headers=teacher_headers,
        json={
            "code": f"BSB-ALG-10A-{uid}",
            "title": f"Algebra, 10-A-{uid}. 3-BSB",
            "subject": "Matematika",
            "gradeLevel": 10,
            "quarter": 3,
            "assessmentType": "BSB",
            "totalQuestions": 2,
            "maxScore": 25.0,
            "targetGroup": "all",
            "targetClassIds": [cls_10a_id],
            "allowPdfTemplate": True,
        },
    )
    assert asm_resp.status_code == 200, asm_resp.text
    asm_data = asm_resp.json()
    asm_id = asm_data["id"]
    assert asm_data["targetClassIds"] == [cls_10a_id]

    # Roster code verification: 10-A sees the exam, 10-B does NOT
    v10a = client.post(
        "/api/v1/auth/admission/verify",
        json={"tenantSlug": "al-xorazmiy", "rosterCode": f"STU-10A-{uid}"},
    ).json()
    v10b = client.post(
        "/api/v1/auth/admission/verify",
        json={"tenantSlug": "al-xorazmiy", "rosterCode": f"STU-10B-{uid}"},
    ).json()
    assert f"bsb-alg-10a-{uid}".lower() in v10a["availableAssessmentIds"]
    assert f"bsb-alg-10a-{uid}".lower() not in v10b["availableAssessmentIds"]

    h10a = {"Authorization": f"Bearer {v10a['sessionToken']}"}
    h10b = {"Authorization": f"Bearer {v10b['sessionToken']}"}

    # Student 10-B is blocked from reading or starting 10-A's exam
    assert client.get(f"/api/v1/assessments/{asm_id}", headers=h10b).status_code == 403
    att_b = client.post(
        "/api/v1/attempts",
        headers=h10b,
        json={"tenantId": "al-xorazmiy", "assessmentId": asm_id, "rosterRecordId": f"STU-10B-{uid}"},
    )
    assert att_b.status_code == 403

    # Student 10-A can read and start 10-A's exam
    assert client.get(f"/api/v1/assessments/{asm_id}", headers=h10a).status_code == 200
    att_a = client.post(
        "/api/v1/attempts",
        headers=h10a,
        json={"tenantId": "al-xorazmiy", "assessmentId": asm_id, "rosterRecordId": f"STU-10A-{uid}"},
    )
    assert att_a.status_code == 200, att_a.text

    # Cleanup
    assert client.delete(f"/api/v1/assessments/{asm_id}", headers=teacher_headers).status_code == 200
