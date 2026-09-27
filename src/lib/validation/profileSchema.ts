import * as yup from "yup";

const passwordRules = /^(?=.*\d)(?=.*[a-z])(?=.*[A-Z])(?=.*[!@#$%^&*]).{8,}$/;

export const profileSchema = yup
  .object({
    currentPassword: yup.string().when("profilePassword", { is: (value: string) => !!value, then: (schema) => schema.required("Current password is required"), otherwise: (schema) => schema.notRequired() }),
    profileUsername: yup.string().notRequired(),
    profilePassword: yup
      .string()
      .transform((value) => (value === "" ? undefined : value))
      .min(8, "Password must be at least 8 characters")
      .matches(passwordRules, {
        message:
          "Password must contain at least 1 uppercase letter, 1 lowercase letter, 1 number, and 1 special character",
      })
      .notRequired(),
    profileImage: yup.string().url("Must be a valid URL").notRequired(),
  })
  .required();
