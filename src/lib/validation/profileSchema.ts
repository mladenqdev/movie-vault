import * as yup from "yup";

export const profileSchema = yup
  .object({
    profileUsername: yup.string().notRequired(),
    profilePassword: yup
      .string()
      .transform((value) => (value === "" ? undefined : value))
      .min(6, "Password must be at least 6 characters")
      .notRequired(),
    profileImage: yup.string().url("Must be a valid URL").notRequired(),
  })
  .required();
