import modal

app = modal.App("deepfake-backend")

image = (
    modal.Image.debian_slim(python_version="3.10")
    # Removed keras-hub since Xception is built into standard TensorFlow
    .pip_install("tensorflow[and-cuda]", "fastapi[standard]", "pillow", "python-multipart", "numpy<2.0")
    # Updated to your Xception file
    .add_local_file("xception_final_model.h5", remote_path="/root/xception_final_model.h5") 
)

@app.function(image=image, gpu="T4", min_containers=0)
@modal.asgi_app()
def fastapi_app():
    import tensorflow as tf
    from fastapi import FastAPI, UploadFile, File, HTTPException
    from fastapi.middleware.cors import CORSMiddleware
    from PIL import Image
    import io
    import numpy as np

    def build_model():
        # Rebuilding Xception architecture for 224x224 inputs (as established previously)
        base = tf.keras.applications.Xception(input_shape=(224, 224, 3), include_top=False, weights=None)
        return tf.keras.Sequential([
            base,
            tf.keras.layers.GlobalAveragePooling2D(),
            tf.keras.layers.Dense(128, activation='relu'),
            tf.keras.layers.Dense(1, activation='sigmoid')
        ])

    print("Loading Xception model...")
    
    # Smart Loader: Tries to load the full model, falls back to architecture reconstruction
    try:
        model = tf.keras.models.load_model('/root/xception_final_model.h5')
        print("Successfully loaded full Xception model!")
    except Exception:
        print("File contains weights only. Reconstructing architecture...")
        model = build_model()
        model.load_weights('/root/xception_final_model.h5')
        print("Successfully loaded Xception weights!")
    
    web_app = FastAPI()
    web_app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

    @web_app.post("/predict")
    async def predict(file: UploadFile = File(...)):
        # 1. Read and resize to 224x224
        contents = await file.read()
        img = Image.open(io.BytesIO(contents)).convert('RGB').resize((224, 224))
        
        # 2. Expand dimensions to create a batch of 1
        img_array = np.expand_dims(np.array(img), axis=0)
        
        # 3. Apply the official Xception mathematical preprocessing
        img_array = tf.keras.applications.xception.preprocess_input(img_array)
        
        # 4. Predict (Returns a single number between 0 and 1)
        prediction = model.predict(img_array)
        raw_score = float(prediction[0][0])
        
        # 5. Handle Binary Output
        if raw_score > 0.5:
            result_label = "Fake"
            confidence = raw_score
        else:
            result_label = "Real"
            # If it scored 0.1 for fake, that means it is 90% confident it is real
            confidence = 1.0 - raw_score 
        
        return {"result": result_label, "confidence": confidence * 100}

    @web_app.post("/predict/batch")
    async def predict_batch(files: list[UploadFile] = File(...)):
        if not files:
            raise HTTPException(status_code=400, detail="No files uploaded.")
        if len(files) > 10:
            raise HTTPException(
                status_code=400,
                detail="Maximum 10 images per batch.",
            )

        batch_arrays = []
        for upload in files:
            contents = await upload.read()
            img = Image.open(io.BytesIO(contents)).convert("RGB").resize((224, 224))
            batch_arrays.append(np.array(img))

        img_batch = np.stack(batch_arrays, axis=0)
        
        # Apply Xception preprocessing to the entire batch
        img_batch = tf.keras.applications.xception.preprocess_input(img_batch)
        
        # Predictions will be an array of shapes like: [[0.8], [0.2], [0.9]]
        predictions = model.predict(img_batch)

        results = []
        for i in range(predictions.shape[0]):
            raw_score = float(predictions[i][0])
            
            if raw_score > 0.5:
                result_label = "Fake"
                confidence = raw_score
            else:
                result_label = "Real"
                confidence = 1.0 - raw_score

            results.append(
                {
                    "index": i + 1,
                    "result": result_label,
                    "confidence": confidence * 100,
                }
            )

        return {"results": results}

    return web_app