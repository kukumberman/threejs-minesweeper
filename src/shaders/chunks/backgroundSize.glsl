#ifndef SIZE_MODE_AUTO
#define SIZE_MODE_AUTO 0
#endif

#ifndef SIZE_MODE_COVER
#define SIZE_MODE_COVER 1
#endif

#ifndef SIZE_MODE_CONTAIN
#define SIZE_MODE_CONTAIN 2
#endif

//! https://stackoverflow.com/questions/21961839/simulation-background-size-cover-in-canvas#answer-60066003
void calculateBackgroundSize(vec2 imageSize, vec2 screenSize, int type, out vec4 result) {
  if (type == SIZE_MODE_AUTO) {
    type = imageSize.x > imageSize.y ? SIZE_MODE_COVER : SIZE_MODE_CONTAIN;
  }

  float imageRatio = imageSize.y / imageSize.x;
  float screenRatio = screenSize.y / screenSize.x;

  if ((imageRatio < screenRatio && type == SIZE_MODE_CONTAIN) ||
    (imageRatio > screenRatio && type == SIZE_MODE_COVER)) {
    float h = screenSize.x * imageRatio;

    result.x = 0.;
    result.y = (screenSize.y - h) / 2.;
    result.z = screenSize.x;
    result.w = h;
  }

  if ((imageRatio > screenRatio && type == SIZE_MODE_CONTAIN) ||
    (imageRatio < screenRatio && type == SIZE_MODE_COVER)) {
    float w = (screenSize.x * screenRatio) / imageRatio;

    result.x = (screenSize.x - w) / 2.;
    result.y = 0.;
    result.z = w;
    result.w = screenSize.y;
  }

  if (imageRatio == screenRatio) {
    result.x = 0.0;
    result.y = 0.0;
    result.z = screenSize.x;
    result.w = screenSize.y;
  }
}
