import * as yup from "yup";

export const reviewSchema = yup.object({
  reviewTitle: yup
    .string()
    .required("Title is required")
    .min(3, "Title must be at least 3 characters"),
  reviewContent: yup.string().required("Review content is required"),
});

export type ReviewFormData = yup.InferType<typeof reviewSchema>;
