import streamlit as st
import google.generativeai as genai
import os
from PIL import Image

GOOGLE_API_KEY="Your Key"
genai.configure(api_key=GOOGLE_API_KEY)


# Streamlit App
def main():
    st.title("Image Analyzer with Google Generative AI")
    st.write("Upload an image, and the app will analyze it using the Gemini model.")

    uploaded_file = st.file_uploader("Upload an Image", type=["png", "jpg", "jpeg"])
    
    if uploaded_file is not None:
        # Display the uploaded image
        image = Image.open(uploaded_file)
        st.image(image, caption="Uploaded Image", use_column_width=True)
        
        # Analyze the image
        st.write("Analyzing the image...")
        try:
            prompt = """
            You are a vision-based analysis model. Analyze the given screenshot image of an admission or counseling form in detail and provide a structured output. Include the following:

            1. **Components**:
               - Identify all text fields, buttons, labels, dropdowns, checkboxes, or other form elements.
               - Provide their positions, labels, and purposes.

            2. **Content Understanding**:
               - Extract all visible text, including placeholders and prefilled data.
               - Detect the state of form elements (e.g., dropdown options, selected/unselected checkboxes).

            3. **Contextual Insights**:
               - Suggest appropriate input for each field based on its label.
               - Highlight incomplete or missing fields.
               - Provide actionable suggestions to improve form usability.

            4. **General Observations**:
               - Identify images, icons, or logos and describe their relevance.
               - Analyze the layout, design patterns, and alignment of the form.

            Return the output in a structured JSON format:
            {
              "Components": [...],
              "Content": {...},
              "Insights": [...],
              "GeneralObservations": [...]
            }
            Ensure the analysis is accurate and comprehensive, focusing on usability and functionality of the form.
            """
            model = genai.GenerativeModel(model_name="gemini-1.5-pro")
            response = model.generate_content([image,prompt ])
            extracted_text = response.text

            if extracted_text:
                st.success("Image Analysis Completed!")
                st.subheader("Extracted Text")
                st.write(extracted_text)
            else:
                st.error("Failed to extract text from the image.")
        
        except Exception as e:
            st.error(f"An error occurred: {e}")

if __name__ == "__main__":
    main()
