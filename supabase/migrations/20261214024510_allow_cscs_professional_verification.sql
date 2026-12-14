-- Extend the existing approved-only professional badge workflow to CSCS.
ALTER TABLE public.professional_verifications
  DROP CONSTRAINT professional_verifications_profession_check,
  DROP CONSTRAINT professional_verifications_check,
  ADD CONSTRAINT professional_verifications_profession_check CHECK (profession IN ('DPT','CPT','PILATES','CSCS')),
  ADD CONSTRAINT professional_verifications_check CHECK (
    (profession = 'DPT' AND length(trim(legal_name)) > 0 AND legal_name IS NOT NULL
      AND license_number IS NOT NULL AND length(trim(license_number)) > 0
      AND license_state IS NOT NULL AND length(trim(license_state)) > 0
      AND years_experience IS NOT NULL AND years_experience BETWEEN 0 AND 80 AND certificate_path IS NULL)
    OR
    (profession IN ('CPT','PILATES','CSCS') AND certificate_path IS NOT NULL
      AND split_part(certificate_path,'/',1) = user_id::text
      AND legal_name IS NULL AND license_number IS NULL AND license_state IS NULL AND years_experience IS NULL)
  );
